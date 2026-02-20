use bytes::Buf;
use syncrabbit_core::error::{SyncRabbitError, Result};
use syncrabbit_core::event::ChangeRow;
use syncrabbit_core::schema::{ColumnInfo, ReplicaIdentity, TableSchema};
use serde_json::Value as JsonValue;

// ── Raw WAL message types ──────────────────────────────────────────

#[derive(Debug)]
pub enum WalMessage {
    Begin(BeginBody),
    Commit(CommitBody),
    Relation(RelationBody),
    Insert(InsertBody),
    Update(UpdateBody),
    Delete(DeleteBody),
    Truncate(TruncateBody),
    /// Message types we don't handle yet (Type, Origin, etc.)
    Unknown(u8),
}

#[derive(Debug)]
pub struct BeginBody {
    pub final_lsn: u64,
    pub timestamp: i64, // microseconds since 2000-01-01
    pub xid: u32,
}

#[derive(Debug)]
pub struct CommitBody {
    pub flags: u8,
    pub commit_lsn: u64,
    pub end_lsn: u64,
    pub timestamp: i64,
}

#[derive(Debug)]
pub struct RelationBody {
    pub relation_id: u32,
    pub namespace: String,
    pub name: String,
    pub replica_identity: u8,
    pub columns: Vec<RelationColumn>,
}

#[derive(Debug)]
pub struct RelationColumn {
    pub flags: u8,
    pub name: String,
    pub type_oid: u32,
    pub type_modifier: i32,
}

#[derive(Debug)]
pub struct InsertBody {
    pub relation_id: u32,
    pub tuple: TupleData,
}

#[derive(Debug)]
pub struct UpdateBody {
    pub relation_id: u32,
    /// Old tuple (present when REPLICA IDENTITY is FULL or the key changed)
    pub old_tuple: Option<TupleData>,
    pub new_tuple: TupleData,
}

#[derive(Debug)]
pub struct DeleteBody {
    pub relation_id: u32,
    pub old_tuple: TupleData,
}

#[derive(Debug)]
pub struct TruncateBody {
    pub flags: u8,
    pub relation_ids: Vec<u32>,
}

#[derive(Debug)]
pub struct TupleData {
    pub columns: Vec<TupleColumnValue>,
}

#[derive(Debug)]
pub enum TupleColumnValue {
    Null,
    UnchangedToast,
    Text(String),
}

// ── Parser ─────────────────────────────────────────────────────────

fn read_cstring(buf: &mut &[u8]) -> Result<String> {
    let pos = buf
        .iter()
        .position(|&b| b == 0)
        .ok_or_else(|| SyncRabbitError::WalParse {
            offset: 0,
            message: "unterminated c-string".into(),
        })?;
    let s = String::from_utf8_lossy(&buf[..pos]).to_string();
    *buf = &buf[pos + 1..]; // skip null terminator
    Ok(s)
}

fn read_i32(buf: &mut &[u8]) -> i32 {
    let val = (&buf[..4]).get_i32();
    *buf = &buf[4..];
    val
}

fn read_u32(buf: &mut &[u8]) -> u32 {
    let val = (&buf[..4]).get_u32();
    *buf = &buf[4..];
    val
}

fn read_u64(buf: &mut &[u8]) -> u64 {
    let val = (&buf[..8]).get_u64();
    *buf = &buf[8..];
    val
}

fn read_i64(buf: &mut &[u8]) -> i64 {
    let val = (&buf[..8]).get_i64();
    *buf = &buf[8..];
    val
}

fn read_u16(buf: &mut &[u8]) -> u16 {
    let val = (&buf[..2]).get_u16();
    *buf = &buf[2..];
    val
}

fn read_u8(buf: &mut &[u8]) -> u8 {
    let val = buf[0];
    *buf = &buf[1..];
    val
}

fn parse_tuple_data(buf: &mut &[u8]) -> Result<TupleData> {
    let num_cols = read_u16(buf) as usize;
    let mut columns = Vec::with_capacity(num_cols);

    for _ in 0..num_cols {
        let col_type = read_u8(buf) as char;
        match col_type {
            'n' => columns.push(TupleColumnValue::Null),
            'u' => columns.push(TupleColumnValue::UnchangedToast),
            't' => {
                let len = read_i32(buf) as usize;
                let text = String::from_utf8_lossy(&buf[..len]).to_string();
                *buf = &buf[len..];
                columns.push(TupleColumnValue::Text(text));
            }
            other => {
                return Err(SyncRabbitError::WalParse {
                    offset: 0,
                    message: format!("unknown tuple column type: '{}'", other),
                });
            }
        }
    }

    Ok(TupleData { columns })
}

fn parse_begin(buf: &mut &[u8]) -> Result<WalMessage> {
    let final_lsn = read_u64(buf);
    let timestamp = read_i64(buf);
    let xid = read_u32(buf);
    Ok(WalMessage::Begin(BeginBody {
        final_lsn,
        timestamp,
        xid,
    }))
}

fn parse_commit(buf: &mut &[u8]) -> Result<WalMessage> {
    let flags = read_u8(buf);
    let commit_lsn = read_u64(buf);
    let end_lsn = read_u64(buf);
    let timestamp = read_i64(buf);
    Ok(WalMessage::Commit(CommitBody {
        flags,
        commit_lsn,
        end_lsn,
        timestamp,
    }))
}

fn parse_relation(buf: &mut &[u8]) -> Result<WalMessage> {
    let relation_id = read_u32(buf);
    let namespace = read_cstring(buf)?;
    let name = read_cstring(buf)?;
    let replica_identity = read_u8(buf);
    let num_cols = read_u16(buf) as usize;

    let mut columns = Vec::with_capacity(num_cols);
    for _ in 0..num_cols {
        let flags = read_u8(buf);
        let col_name = read_cstring(buf)?;
        let type_oid = read_u32(buf);
        let type_modifier = read_i32(buf);
        columns.push(RelationColumn {
            flags,
            name: col_name,
            type_oid,
            type_modifier,
        });
    }

    Ok(WalMessage::Relation(RelationBody {
        relation_id,
        namespace,
        name,
        replica_identity,
        columns,
    }))
}

fn parse_insert(buf: &mut &[u8]) -> Result<WalMessage> {
    let relation_id = read_u32(buf);
    let _new_marker = read_u8(buf); // should be 'N'
    let tuple = parse_tuple_data(buf)?;
    Ok(WalMessage::Insert(InsertBody { relation_id, tuple }))
}

fn parse_update(buf: &mut &[u8]) -> Result<WalMessage> {
    let relation_id = read_u32(buf);

    // Next byte indicates if old tuple is present:
    // 'K' = old key, 'O' = old full row, 'N' = new tuple (no old)
    let marker = read_u8(buf);
    let old_tuple = match marker as char {
        'K' | 'O' => {
            let old = parse_tuple_data(buf)?;
            let _new_marker = read_u8(buf); // 'N'
            Some(old)
        }
        'N' => None,
        _ => {
            return Err(SyncRabbitError::WalParse {
                offset: 0,
                message: format!("unexpected update marker: '{}'", marker as char),
            });
        }
    };

    let new_tuple = parse_tuple_data(buf)?;

    Ok(WalMessage::Update(UpdateBody {
        relation_id,
        old_tuple,
        new_tuple,
    }))
}

fn parse_delete(buf: &mut &[u8]) -> Result<WalMessage> {
    let relation_id = read_u32(buf);
    let _marker = read_u8(buf); // 'K' or 'O'
    let old_tuple = parse_tuple_data(buf)?;
    Ok(WalMessage::Delete(DeleteBody {
        relation_id,
        old_tuple,
    }))
}

fn parse_truncate(buf: &mut &[u8]) -> Result<WalMessage> {
    let num_relations = read_u32(buf) as usize;
    let flags = read_u8(buf);
    let mut relation_ids = Vec::with_capacity(num_relations);
    for _ in 0..num_relations {
        relation_ids.push(read_u32(buf));
    }
    Ok(WalMessage::Truncate(TruncateBody {
        flags,
        relation_ids,
    }))
}

/// Parse a single pgoutput message from raw bytes.
/// The first byte is the message type identifier.
pub fn parse_wal_message(data: &[u8]) -> Result<WalMessage> {
    if data.is_empty() {
        return Err(SyncRabbitError::WalParse {
            offset: 0,
            message: "empty message".into(),
        });
    }

    let msg_type = data[0];
    let mut buf = &data[1..];

    match msg_type {
        b'B' => parse_begin(&mut buf),
        b'C' => parse_commit(&mut buf),
        b'R' => parse_relation(&mut buf),
        b'I' => parse_insert(&mut buf),
        b'U' => parse_update(&mut buf),
        b'D' => parse_delete(&mut buf),
        b'T' => parse_truncate(&mut buf),
        _ => Ok(WalMessage::Unknown(msg_type)),
    }
}

// ── Conversion: TupleData + Schema → ChangeRow ─────────────────────

/// Known Postgres type OIDs for text-to-JSON conversion.
mod pg_type_oid {
    pub const BOOL: u32 = 16;
    pub const INT2: u32 = 21;
    pub const INT4: u32 = 23;
    pub const INT8: u32 = 20;
    pub const FLOAT4: u32 = 700;
    pub const FLOAT8: u32 = 701;
    pub const NUMERIC: u32 = 1700;
    pub const TEXT: u32 = 25;
    pub const VARCHAR: u32 = 1043;
    pub const BPCHAR: u32 = 1042;
    pub const JSON: u32 = 114;
    pub const JSONB: u32 = 3802;
    pub const UUID: u32 = 2950;
}

/// Convert a text-format Postgres value to an appropriate JSON value,
/// using the column's type OID for guidance.
fn pg_text_to_json(text: &str, type_oid: u32) -> JsonValue {
    match type_oid {
        pg_type_oid::BOOL => match text {
            "t" | "true" => JsonValue::Bool(true),
            "f" | "false" => JsonValue::Bool(false),
            _ => JsonValue::String(text.to_string()),
        },
        pg_type_oid::INT2 | pg_type_oid::INT4 | pg_type_oid::INT8 => text
            .parse::<i64>()
            .map(|n| JsonValue::Number(n.into()))
            .unwrap_or_else(|_| JsonValue::String(text.to_string())),
        pg_type_oid::FLOAT4 | pg_type_oid::FLOAT8 => text
            .parse::<f64>()
            .ok()
            .and_then(|f| serde_json::Number::from_f64(f))
            .map(JsonValue::Number)
            .unwrap_or_else(|| JsonValue::String(text.to_string())),
        pg_type_oid::NUMERIC => {
            // Try integer first, then float
            if let Ok(n) = text.parse::<i64>() {
                JsonValue::Number(n.into())
            } else if let Ok(f) = text.parse::<f64>() {
                serde_json::Number::from_f64(f)
                    .map(JsonValue::Number)
                    .unwrap_or_else(|| JsonValue::String(text.to_string()))
            } else {
                JsonValue::String(text.to_string())
            }
        }
        pg_type_oid::JSON | pg_type_oid::JSONB => serde_json::from_str(text)
            .unwrap_or_else(|_| JsonValue::String(text.to_string())),
        _ => JsonValue::String(text.to_string()),
    }
}

/// Convert a parsed tuple + schema into a ChangeRow (column_name -> JSON value).
pub fn tuple_to_change_row(tuple: &TupleData, schema: &TableSchema) -> ChangeRow {
    let mut row = ChangeRow::new();

    for (i, col_val) in tuple.columns.iter().enumerate() {
        if let Some(col_info) = schema.columns.get(i) {
            let json_val = match col_val {
                TupleColumnValue::Null => JsonValue::Null,
                TupleColumnValue::UnchangedToast => continue, // skip unchanged
                TupleColumnValue::Text(text) => pg_text_to_json(text, col_info.type_oid),
            };
            row.insert(col_info.name.clone(), json_val);
        }
    }

    row
}

/// Convert a RelationBody into a TableSchema for caching.
pub fn relation_to_schema(rel: &RelationBody) -> TableSchema {
    TableSchema {
        relation_id: rel.relation_id,
        schema_name: rel.namespace.clone(),
        table_name: rel.name.clone(),
        replica_identity: ReplicaIdentity::from(rel.replica_identity),
        columns: rel
            .columns
            .iter()
            .map(|c| ColumnInfo {
                name: c.name.clone(),
                type_oid: c.type_oid,
                type_modifier: c.type_modifier,
                is_key: c.flags == 1,
            })
            .collect(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_parse_begin() {
        let mut data = vec![b'B'];
        data.extend_from_slice(&100u64.to_be_bytes()); // final_lsn
        data.extend_from_slice(&200i64.to_be_bytes()); // timestamp
        data.extend_from_slice(&42u32.to_be_bytes()); // xid

        let msg = parse_wal_message(&data).unwrap();
        match msg {
            WalMessage::Begin(b) => {
                assert_eq!(b.final_lsn, 100);
                assert_eq!(b.timestamp, 200);
                assert_eq!(b.xid, 42);
            }
            _ => panic!("expected Begin"),
        }
    }

    #[test]
    fn test_parse_commit() {
        let mut data = vec![b'C'];
        data.push(0); // flags
        data.extend_from_slice(&10u64.to_be_bytes()); // commit_lsn
        data.extend_from_slice(&20u64.to_be_bytes()); // end_lsn
        data.extend_from_slice(&30i64.to_be_bytes()); // timestamp

        let msg = parse_wal_message(&data).unwrap();
        match msg {
            WalMessage::Commit(c) => {
                assert_eq!(c.commit_lsn, 10);
                assert_eq!(c.end_lsn, 20);
                assert_eq!(c.timestamp, 30);
            }
            _ => panic!("expected Commit"),
        }
    }

    #[test]
    fn test_parse_relation() {
        let mut data = vec![b'R'];
        data.extend_from_slice(&1u32.to_be_bytes()); // relation_id
        data.extend_from_slice(b"public\0"); // namespace
        data.extend_from_slice(b"users\0"); // name
        data.push(b'd'); // replica identity = default
        data.extend_from_slice(&2u16.to_be_bytes()); // 2 columns
        // Column 1: id
        data.push(1); // flags (is_key)
        data.extend_from_slice(b"id\0");
        data.extend_from_slice(&23u32.to_be_bytes()); // INT4
        data.extend_from_slice(&(-1i32).to_be_bytes()); // type_modifier
        // Column 2: name
        data.push(0); // flags
        data.extend_from_slice(b"name\0");
        data.extend_from_slice(&25u32.to_be_bytes()); // TEXT
        data.extend_from_slice(&(-1i32).to_be_bytes());

        let msg = parse_wal_message(&data).unwrap();
        match msg {
            WalMessage::Relation(r) => {
                assert_eq!(r.relation_id, 1);
                assert_eq!(r.namespace, "public");
                assert_eq!(r.name, "users");
                assert_eq!(r.columns.len(), 2);
                assert_eq!(r.columns[0].name, "id");
                assert!(r.columns[0].flags == 1);
                assert_eq!(r.columns[1].name, "name");
            }
            _ => panic!("expected Relation"),
        }
    }

    #[test]
    fn test_parse_insert() {
        let mut data = vec![b'I'];
        data.extend_from_slice(&1u32.to_be_bytes()); // relation_id
        data.push(b'N'); // new tuple marker
        data.extend_from_slice(&2u16.to_be_bytes()); // 2 columns
        // col 1: text "42"
        data.push(b't');
        data.extend_from_slice(&2i32.to_be_bytes());
        data.extend_from_slice(b"42");
        // col 2: null
        data.push(b'n');

        let msg = parse_wal_message(&data).unwrap();
        match msg {
            WalMessage::Insert(i) => {
                assert_eq!(i.relation_id, 1);
                assert_eq!(i.tuple.columns.len(), 2);
                match &i.tuple.columns[0] {
                    TupleColumnValue::Text(t) => assert_eq!(t, "42"),
                    _ => panic!("expected Text"),
                }
                assert!(matches!(i.tuple.columns[1], TupleColumnValue::Null));
            }
            _ => panic!("expected Insert"),
        }
    }

    #[test]
    fn test_pg_text_to_json() {
        assert_eq!(pg_text_to_json("t", pg_type_oid::BOOL), JsonValue::Bool(true));
        assert_eq!(pg_text_to_json("f", pg_type_oid::BOOL), JsonValue::Bool(false));
        assert_eq!(pg_text_to_json("42", pg_type_oid::INT4), serde_json::json!(42));
        assert_eq!(pg_text_to_json("3.14", pg_type_oid::FLOAT8), serde_json::json!(3.14));
        assert_eq!(
            pg_text_to_json(r#"{"key":"val"}"#, pg_type_oid::JSONB),
            serde_json::json!({"key": "val"})
        );
        assert_eq!(
            pg_text_to_json("hello", pg_type_oid::TEXT),
            JsonValue::String("hello".into())
        );
    }

    #[test]
    fn test_tuple_to_change_row() {
        let schema = TableSchema {
            relation_id: 1,
            schema_name: "public".into(),
            table_name: "users".into(),
            replica_identity: ReplicaIdentity::Default,
            columns: vec![
                ColumnInfo {
                    name: "id".into(),
                    type_oid: pg_type_oid::INT4,
                    type_modifier: -1,
                    is_key: true,
                },
                ColumnInfo {
                    name: "name".into(),
                    type_oid: pg_type_oid::TEXT,
                    type_modifier: -1,
                    is_key: false,
                },
            ],
        };

        let tuple = TupleData {
            columns: vec![
                TupleColumnValue::Text("1".into()),
                TupleColumnValue::Text("Alice".into()),
            ],
        };

        let row = tuple_to_change_row(&tuple, &schema);
        assert_eq!(row.get("id"), Some(&serde_json::json!(1)));
        assert_eq!(row.get("name"), Some(&serde_json::json!("Alice")));
    }
}
