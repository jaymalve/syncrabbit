use std::sync::Arc;
use std::sync::Mutex;

use chrono::{DateTime, Datelike, Utc};
use dashmap::DashMap;
use tokio::sync::broadcast;

use syncrabbit_core::error::Result;
use syncrabbit_core::event::CdcEvent;
use syncrabbit_core::subscription::{SessionId, Subscription, SubscriptionId};

use crate::registry::SubscriptionRegistry;
use crate::sieve::Sieve;

#[derive(Debug, Clone)]
pub struct UsageSnapshot {
    pub outbound_deliveries_mtd: u64,
    pub egress_bytes_mtd: u64,
    pub peak_concurrent_subscriptions_mtd: usize,
    pub current_concurrent_subscriptions: usize,
    pub window_start_utc: DateTime<Utc>,
    pub last_updated_at: DateTime<Utc>,
}

#[derive(Debug)]
struct UsageMeter {
    window_year: i32,
    window_month: u32,
    window_start_utc: DateTime<Utc>,
    outbound_deliveries_mtd: u64,
    egress_bytes_mtd: u64,
    peak_concurrent_subscriptions_mtd: usize,
    last_updated_at: DateTime<Utc>,
}

impl UsageMeter {
    fn new(now: DateTime<Utc>) -> Self {
        let window_start_utc = month_start_utc(now);
        Self {
            window_year: now.year(),
            window_month: now.month(),
            window_start_utc,
            outbound_deliveries_mtd: 0,
            egress_bytes_mtd: 0,
            peak_concurrent_subscriptions_mtd: 0,
            last_updated_at: now,
        }
    }

    fn ensure_month_window(&mut self, now: DateTime<Utc>, current_concurrent_subscriptions: usize) {
        if self.window_year == now.year() && self.window_month == now.month() {
            return;
        }

        self.window_year = now.year();
        self.window_month = now.month();
        self.window_start_utc = month_start_utc(now);
        self.outbound_deliveries_mtd = 0;
        self.egress_bytes_mtd = 0;
        self.peak_concurrent_subscriptions_mtd = current_concurrent_subscriptions;
        self.last_updated_at = now;
    }

    fn update_peak(&mut self, current_concurrent_subscriptions: usize, now: DateTime<Utc>) {
        self.ensure_month_window(now, current_concurrent_subscriptions);
        if current_concurrent_subscriptions > self.peak_concurrent_subscriptions_mtd {
            self.peak_concurrent_subscriptions_mtd = current_concurrent_subscriptions;
        }
        self.last_updated_at = now;
    }

    fn record_delivery(
        &mut self,
        payload_bytes: u64,
        current_concurrent_subscriptions: usize,
        now: DateTime<Utc>,
    ) {
        self.ensure_month_window(now, current_concurrent_subscriptions);
        self.outbound_deliveries_mtd = self.outbound_deliveries_mtd.saturating_add(1);
        self.egress_bytes_mtd = self.egress_bytes_mtd.saturating_add(payload_bytes);
        if current_concurrent_subscriptions > self.peak_concurrent_subscriptions_mtd {
            self.peak_concurrent_subscriptions_mtd = current_concurrent_subscriptions;
        }
        self.last_updated_at = now;
    }

    fn snapshot(
        &mut self,
        current_concurrent_subscriptions: usize,
        now: DateTime<Utc>,
    ) -> UsageSnapshot {
        self.ensure_month_window(now, current_concurrent_subscriptions);
        if current_concurrent_subscriptions > self.peak_concurrent_subscriptions_mtd {
            self.peak_concurrent_subscriptions_mtd = current_concurrent_subscriptions;
        }
        UsageSnapshot {
            outbound_deliveries_mtd: self.outbound_deliveries_mtd,
            egress_bytes_mtd: self.egress_bytes_mtd,
            peak_concurrent_subscriptions_mtd: self.peak_concurrent_subscriptions_mtd,
            current_concurrent_subscriptions,
            window_start_utc: self.window_start_utc,
            last_updated_at: self.last_updated_at,
        }
    }
}

fn month_start_utc(now: DateTime<Utc>) -> DateTime<Utc> {
    let month_start_date = now
        .date_naive()
        .with_day(1)
        .expect("current month always has day 1");
    let naive_dt = month_start_date
        .and_hms_opt(0, 0, 0)
        .expect("00:00:00 is always a valid UTC time");
    DateTime::<Utc>::from_naive_utc_and_offset(naive_dt, Utc)
}

/// Central coordinator that ties subscriptions, the sieve, and event dispatch together.
pub struct SubscriptionManager {
    registry: Arc<SubscriptionRegistry>,
    sieve: Arc<Sieve>,
    /// SubscriptionId -> broadcast sender for that subscription's CDC events
    notifiers: DashMap<SubscriptionId, broadcast::Sender<CdcEvent>>,
    usage: Mutex<UsageMeter>,
}

impl SubscriptionManager {
    pub fn new() -> Self {
        let now = Utc::now();
        Self {
            registry: Arc::new(SubscriptionRegistry::new()),
            sieve: Arc::new(Sieve::new()),
            notifiers: DashMap::new(),
            usage: Mutex::new(UsageMeter::new(now)),
        }
    }

    /// Subscribe a client session to a table.
    /// Returns the subscription ID, a broadcast receiver for CDC events, and the
    /// total subscription count after this insertion (useful for detecting 0→1 transitions).
    pub fn subscribe(
        &self,
        session_id: SessionId,
        table: &str,
    ) -> Result<(SubscriptionId, broadcast::Receiver<CdcEvent>, usize)> {
        let sub = Subscription {
            id: uuid::Uuid::new_v4(),
            session_id,
            table: table.to_string(),
            created_at: Utc::now(),
        };

        let sub_id = sub.id;
        let (tx, rx) = broadcast::channel(256);

        self.sieve.register(&sub);
        self.registry.insert(sub);
        self.notifiers.insert(sub_id, tx);
        self.refresh_peak_usage();

        let count = self.registry.count();

        tracing::info!(
            sub_id = %sub_id,
            session_id = %session_id,
            table = %table,
            "new subscription registered"
        );

        Ok((sub_id, rx, count))
    }

    /// Unsubscribe a specific subscription.
    /// Returns the total subscription count after removal.
    pub fn unsubscribe(&self, sub_id: &SubscriptionId) -> usize {
        if let Some(sub) = self.registry.remove(sub_id) {
            self.sieve.unregister(&sub);
            self.notifiers.remove(sub_id);
            self.refresh_peak_usage();
            tracing::info!(sub_id = %sub_id, "subscription removed");
        }
        self.registry.count()
    }

    /// Remove all subscriptions for a disconnected session.
    /// Returns the removed subscription IDs and the total count after removal.
    pub fn remove_session(&self, session_id: &SessionId) -> (Vec<SubscriptionId>, usize) {
        let sub_ids = self.registry.remove_session(session_id);
        for sub_id in &sub_ids {
            self.notifiers.remove(sub_id);
        }
        self.refresh_peak_usage();
        if !sub_ids.is_empty() {
            tracing::info!(
                session_id = %session_id,
                count = sub_ids.len(),
                "session subscriptions cleaned up"
            );
        }
        let remaining = self.registry.count();
        (sub_ids, remaining)
    }

    /// Dispatch a CDC event to all matching subscriptions.
    /// Called by the CDC event loop for every event.
    pub fn dispatch(&self, event: &CdcEvent) {
        let matched = self.sieve.match_event(event);

        for sub_id in matched {
            if let Some(tx) = self.notifiers.get(&sub_id) {
                match tx.send(event.clone()) {
                    Ok(_) => {}
                    Err(_) => {
                        tracing::trace!(sub_id = %sub_id, "no receivers for subscription");
                    }
                }
            }
        }
    }

    pub fn subscription_count(&self) -> usize {
        self.registry.count()
    }

    pub fn record_delivery(&self, payload_bytes: usize) {
        let now = Utc::now();
        let current_concurrent = self.registry.count();
        self.with_usage_mut(|usage| {
            usage.record_delivery(payload_bytes as u64, current_concurrent, now);
        });
    }

    pub fn usage_snapshot(&self) -> UsageSnapshot {
        let now = Utc::now();
        let current_concurrent = self.registry.count();
        self.with_usage_mut(|usage| usage.snapshot(current_concurrent, now))
    }

    fn refresh_peak_usage(&self) {
        let now = Utc::now();
        let current_concurrent = self.registry.count();
        self.with_usage_mut(|usage| usage.update_peak(current_concurrent, now));
    }

    fn with_usage_mut<R>(&self, f: impl FnOnce(&mut UsageMeter) -> R) -> R {
        match self.usage.lock() {
            Ok(mut guard) => f(&mut guard),
            Err(poisoned) => {
                let mut guard = poisoned.into_inner();
                f(&mut guard)
            }
        }
    }
}
