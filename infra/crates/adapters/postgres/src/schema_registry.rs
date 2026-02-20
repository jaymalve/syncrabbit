use dashmap::DashMap;
use syncrabbit_core::schema::TableSchema;

/// Caches Relation messages so we can map OIDs to column names.
/// Postgres sends a Relation message before the first DML for a table
/// (and again if the table structure changes via DDL).
pub struct SchemaRegistry {
    schemas: DashMap<u32, TableSchema>,
}

impl SchemaRegistry {
    pub fn new() -> Self {
        Self {
            schemas: DashMap::new(),
        }
    }

    pub fn upsert(&self, relation_id: u32, schema: TableSchema) {
        self.schemas.insert(relation_id, schema);
    }

    pub fn get(&self, relation_id: u32) -> Option<TableSchema> {
        self.schemas.get(&relation_id).map(|r| r.clone())
    }
}
