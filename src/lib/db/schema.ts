import { getDb } from './index';
import { DEFAULT_LANE, DEFAULT_LTL_ITEM } from '../constants';

export function initDb(): void {
  const db = getDb();

  db.exec(`
    CREATE TABLE IF NOT EXISTS lanes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      origin_zip TEXT NOT NULL,
      origin_city TEXT NOT NULL,
      dest_zip TEXT NOT NULL,
      dest_city TEXT NOT NULL,
      shipment_type TEXT NOT NULL DEFAULT 'LTL',
      vehicle_type TEXT,
      default_items TEXT DEFAULT '[]',
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS quotes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      lane_id INTEGER NOT NULL,
      quoted_at TEXT NOT NULL DEFAULT (datetime('now')),
      carrier_name TEXT NOT NULL,
      rate REAL NOT NULL,
      fuel_surcharge REAL DEFAULT 0,
      transit_days INTEGER,
      service_level TEXT,
      shipment_type TEXT,
      raw_response TEXT,
      FOREIGN KEY (lane_id) REFERENCES lanes(id)
    );

    CREATE TABLE IF NOT EXISTS agent_runs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      agent_id TEXT NOT NULL,
      started_at TEXT NOT NULL DEFAULT (datetime('now')),
      completed_at TEXT,
      status TEXT NOT NULL DEFAULT 'running',
      summary TEXT,
      findings TEXT DEFAULT '[]',
      lanes_checked INTEGER DEFAULT 0,
      quotes_fetched INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS savings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      agent_run_id INTEGER,
      lane_id INTEGER,
      type TEXT NOT NULL,
      current_rate REAL NOT NULL,
      suggested_rate REAL NOT NULL,
      savings_amount REAL NOT NULL,
      description TEXT,
      status TEXT NOT NULL DEFAULT 'identified',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (agent_run_id) REFERENCES agent_runs(id),
      FOREIGN KEY (lane_id) REFERENCES lanes(id)
    );

    CREATE TABLE IF NOT EXISTS shipments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      lane_id INTEGER,
      ship_date TEXT NOT NULL,
      pallet_count INTEGER,
      weight REAL,
      status TEXT NOT NULL DEFAULT 'planned',
      booked_rate REAL,
      carrier_name TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (lane_id) REFERENCES lanes(id)
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS email_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      message_id TEXT UNIQUE,
      thread_id TEXT,
      direction TEXT NOT NULL DEFAULT 'inbound',
      from_address TEXT NOT NULL,
      to_address TEXT NOT NULL,
      subject TEXT NOT NULL DEFAULT '',
      body_text TEXT NOT NULL DEFAULT '',
      body_html TEXT,
      received_at TEXT NOT NULL DEFAULT (datetime('now')),
      classification TEXT,
      status TEXT NOT NULL DEFAULT 'new',
      draft_response TEXT,
      approved_by TEXT,
      approved_at TEXT,
      sent_at TEXT,
      related_shipment_id INTEGER,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (related_shipment_id) REFERENCES shipments(id)
    );

    CREATE TABLE IF NOT EXISTS email_rules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      condition_json TEXT NOT NULL DEFAULT '{}',
      action TEXT NOT NULL DEFAULT 'auto_classify',
      template_id TEXT,
      priority INTEGER NOT NULL DEFAULT 0,
      enabled INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS email_attachments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email_id INTEGER NOT NULL,
      filename TEXT NOT NULL,
      content_type TEXT NOT NULL DEFAULT 'application/octet-stream',
      size_bytes INTEGER NOT NULL DEFAULT 0,
      storage_path TEXT NOT NULL,
      extracted_text TEXT,
      matched_shipment_id INTEGER,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (email_id) REFERENCES email_messages(id),
      FOREIGN KEY (matched_shipment_id) REFERENCES shipments(id)
    );

    CREATE TABLE IF NOT EXISTS email_feedback (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email_id INTEGER NOT NULL UNIQUE,
      original_intent TEXT,
      corrected_intent TEXT,
      original_draft TEXT,
      edited_draft TEXT,
      feedback_type TEXT NOT NULL DEFAULT 'edit',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (email_id) REFERENCES email_messages(id)
    );

    CREATE TABLE IF NOT EXISTS email_metrics (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL UNIQUE,
      emails_received INTEGER NOT NULL DEFAULT 0,
      emails_classified INTEGER NOT NULL DEFAULT 0,
      emails_auto_responded INTEGER NOT NULL DEFAULT 0,
      emails_escalated INTEGER NOT NULL DEFAULT 0,
      avg_confidence REAL NOT NULL DEFAULT 0,
      avg_approval_time_seconds REAL NOT NULL DEFAULT 0,
      edit_rate REAL NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS customer_preferences (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email_address TEXT NOT NULL UNIQUE,
      name TEXT,
      company TEXT,
      preferred_carrier TEXT,
      preferred_service TEXT,
      notes TEXT,
      interaction_count INTEGER NOT NULL DEFAULT 0,
      last_interaction TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS email_dead_letters (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email_id INTEGER NOT NULL,
      error_message TEXT NOT NULL,
      error_count INTEGER NOT NULL DEFAULT 1,
      last_attempt TEXT NOT NULL DEFAULT (datetime('now')),
      resolved INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (email_id) REFERENCES email_messages(id)
    );

    CREATE TABLE IF NOT EXISTS email_queue (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email_id INTEGER NOT NULL,
      operation TEXT NOT NULL DEFAULT 'classify',
      priority INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'pending',
      attempts INTEGER NOT NULL DEFAULT 0,
      max_attempts INTEGER NOT NULL DEFAULT 3,
      next_attempt_at TEXT NOT NULL DEFAULT (datetime('now')),
      locked_by TEXT,
      locked_at TEXT,
      error_message TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (email_id) REFERENCES email_messages(id)
    );

    CREATE TABLE IF NOT EXISTS shipment_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      shipment_id INTEGER NOT NULL,
      event_type TEXT NOT NULL,
      event_data TEXT,
      source TEXT NOT NULL DEFAULT 'manual',
      source_email_id INTEGER,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (shipment_id) REFERENCES shipments(id),
      FOREIGN KEY (source_email_id) REFERENCES email_messages(id)
    );

    CREATE TABLE IF NOT EXISTS carrier_stats (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      carrier_name TEXT NOT NULL,
      origin_zip TEXT,
      dest_zip TEXT,
      total_loads INTEGER NOT NULL DEFAULT 0,
      on_time_count INTEGER NOT NULL DEFAULT 0,
      late_count INTEGER NOT NULL DEFAULT 0,
      damage_count INTEGER NOT NULL DEFAULT 0,
      invoice_dispute_count INTEGER NOT NULL DEFAULT 0,
      avg_quote_response_hours REAL NOT NULL DEFAULT 0,
      total_quotes_requested INTEGER NOT NULL DEFAULT 0,
      total_quotes_accepted INTEGER NOT NULL DEFAULT 0,
      last_load_date TEXT,
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(carrier_name, origin_zip, dest_zip)
    );

    CREATE TABLE IF NOT EXISTS monitoring_alerts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      type TEXT NOT NULL,
      entity_type TEXT,
      entity_id INTEGER,
      entity_name TEXT,
      message TEXT NOT NULL,
      severity TEXT NOT NULL DEFAULT 'medium',
      status TEXT NOT NULL DEFAULT 'open',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      resolved_at TEXT
    );

  `);

  // Run CREATE TABLE migrations (idempotent via try/catch)
  const createStatements = [
    `CREATE TABLE IF NOT EXISTS carrier_contacts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      carrier_name TEXT NOT NULL,
      contact_name TEXT,
      email TEXT NOT NULL UNIQUE,
      phone TEXT,
      equipment_types TEXT DEFAULT 'dry_van',
      preferred_lanes TEXT,
      notes TEXT,
      is_active INTEGER DEFAULT 1,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    )`,
    `CREATE TABLE IF NOT EXISTS carrier_blasts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email_id INTEGER NOT NULL,
      origin_city TEXT,
      origin_zip TEXT,
      destination_city TEXT,
      destination_zip TEXT,
      equipment_type TEXT DEFAULT 'dry_van',
      weight_lbs INTEGER,
      pickup_date TEXT,
      delivery_date TEXT,
      commodity TEXT,
      special_instructions TEXT,
      shipper_email TEXT,
      acknowledgment_sent INTEGER DEFAULT 0,
      acknowledgment_sent_at TEXT,
      status TEXT DEFAULT 'pending',
      response_deadline TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    )`,
    `CREATE TABLE IF NOT EXISTS carrier_blast_recipients (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      blast_id INTEGER NOT NULL,
      carrier_contact_id INTEGER NOT NULL,
      blast_sent_at TEXT,
      responded_at TEXT,
      rate_quoted REAL,
      available INTEGER,
      response_notes TEXT,
      follow_up_sent_at TEXT,
      follow_up_count INTEGER DEFAULT 0,
      UNIQUE(blast_id, carrier_contact_id)
    )`,
    `CREATE TABLE IF NOT EXISTS quote_follow_ups (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      blast_id INTEGER NOT NULL,
      shipper_email TEXT NOT NULL,
      quote_amount REAL,
      quote_sent_at TEXT NOT NULL,
      follow_up_count INTEGER DEFAULT 0,
      last_follow_up_at TEXT,
      status TEXT DEFAULT 'pending',
      created_at TEXT DEFAULT (datetime('now'))
    )`,
    `CREATE TABLE IF NOT EXISTS load_documents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      load_id INTEGER NOT NULL,
      document_type TEXT NOT NULL,
      filename TEXT NOT NULL,
      storage_path TEXT NOT NULL,
      source_email_id INTEGER,
      uploaded_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (load_id) REFERENCES shipments(id),
      FOREIGN KEY (source_email_id) REFERENCES email_messages(id)
    )`,
    `CREATE TABLE IF NOT EXISTS carrier_documents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      carrier_contact_id INTEGER NOT NULL,
      document_type TEXT NOT NULL,
      filename TEXT NOT NULL,
      storage_path TEXT NOT NULL,
      uploaded_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (carrier_contact_id) REFERENCES carrier_contacts(id)
    )`,
  ];
  for (const sql of createStatements) {
    try { db.exec(sql); } catch { /* table already exists */ }
  }

  // Run CREATE INDEX migrations for new tables (idempotent via try/catch)
  const newIndexStatements = [
    'CREATE INDEX IF NOT EXISTS idx_carrier_blasts_email_id ON carrier_blasts(email_id)',
    'CREATE INDEX IF NOT EXISTS idx_carrier_blasts_status ON carrier_blasts(status)',
    'CREATE INDEX IF NOT EXISTS idx_carrier_blast_recipients_blast_id ON carrier_blast_recipients(blast_id)',
    'CREATE INDEX IF NOT EXISTS idx_carrier_blast_recipients_carrier_contact_id ON carrier_blast_recipients(carrier_contact_id)',
    'CREATE INDEX IF NOT EXISTS idx_quote_follow_ups_blast_id ON quote_follow_ups(blast_id)',
    'CREATE INDEX IF NOT EXISTS idx_quote_follow_ups_status ON quote_follow_ups(status)',
    'CREATE INDEX IF NOT EXISTS idx_load_documents_load_id ON load_documents(load_id)',
    'CREATE INDEX IF NOT EXISTS idx_carrier_documents_carrier ON carrier_documents(carrier_contact_id)',
    'CREATE INDEX IF NOT EXISTS idx_shipments_customer_email ON shipments(customer_email)',
  ];
  for (const sql of newIndexStatements) {
    try { db.exec(sql); } catch { /* index already exists */ }
  }

  // Run ALTER TABLE migrations (idempotent via try/catch)
  const alterStatements = [
    "ALTER TABLE email_messages ADD COLUMN priority INTEGER NOT NULL DEFAULT 0",
    "ALTER TABLE email_messages ADD COLUMN thread_root_id TEXT",
    "CREATE INDEX IF NOT EXISTS idx_email_messages_thread_root ON email_messages(thread_root_id)",
    "ALTER TABLE email_messages ADD COLUMN has_attachments INTEGER NOT NULL DEFAULT 0",
    "ALTER TABLE email_messages ADD COLUMN auto_responded INTEGER NOT NULL DEFAULT 0",
    "ALTER TABLE email_messages ADD COLUMN references_header TEXT",
    "ALTER TABLE email_messages ADD COLUMN draft_response_html TEXT",
    "ALTER TABLE email_rules ADD COLUMN auto_respond INTEGER NOT NULL DEFAULT 0",
    "ALTER TABLE email_rules ADD COLUMN response_template TEXT",
    "ALTER TABLE email_rules ADD COLUMN match_count INTEGER NOT NULL DEFAULT 0",
    "ALTER TABLE email_rules ADD COLUMN last_matched_at TEXT",
    "ALTER TABLE email_messages ADD COLUMN cc_addresses TEXT",
    "ALTER TABLE email_messages ADD COLUMN reply_to_address TEXT",
    "ALTER TABLE shipments ADD COLUMN pro_number TEXT",
    "ALTER TABLE shipments ADD COLUMN bol_number TEXT",
    "ALTER TABLE shipments ADD COLUMN load_number TEXT",
    "ALTER TABLE shipments ADD COLUMN customer_email TEXT",
    "ALTER TABLE shipments ADD COLUMN customer_name TEXT",
    "ALTER TABLE shipments ADD COLUMN carrier_contact_email TEXT",
    "ALTER TABLE shipments ADD COLUMN pickup_address TEXT",
    "ALTER TABLE shipments ADD COLUMN delivery_address TEXT",
    "ALTER TABLE shipments ADD COLUMN scheduled_pickup TEXT",
    "ALTER TABLE shipments ADD COLUMN scheduled_delivery TEXT",
    "ALTER TABLE shipments ADD COLUMN actual_pickup TEXT",
    "ALTER TABLE shipments ADD COLUMN actual_delivery TEXT",
    "ALTER TABLE shipments ADD COLUMN exception_reason TEXT",
    // Indexes (run after columns exist)
    "CREATE INDEX IF NOT EXISTS idx_quotes_lane_id ON quotes(lane_id)",
    "CREATE INDEX IF NOT EXISTS idx_quotes_quoted_at ON quotes(quoted_at)",
    "CREATE INDEX IF NOT EXISTS idx_agent_runs_agent_id ON agent_runs(agent_id)",
    "CREATE INDEX IF NOT EXISTS idx_savings_agent_run_id ON savings(agent_run_id)",
    "CREATE INDEX IF NOT EXISTS idx_shipments_lane_id ON shipments(lane_id)",
    "CREATE INDEX IF NOT EXISTS idx_shipments_ship_date ON shipments(ship_date)",
    "CREATE INDEX IF NOT EXISTS idx_email_messages_status ON email_messages(status)",
    "CREATE INDEX IF NOT EXISTS idx_email_messages_received_at ON email_messages(received_at)",
    "CREATE INDEX IF NOT EXISTS idx_email_messages_message_id ON email_messages(message_id)",
    "CREATE INDEX IF NOT EXISTS idx_email_messages_from ON email_messages(from_address)",
    "CREATE INDEX IF NOT EXISTS idx_email_messages_priority ON email_messages(priority DESC)",
    "CREATE INDEX IF NOT EXISTS idx_email_attachments_email ON email_attachments(email_id)",
    "CREATE INDEX IF NOT EXISTS idx_email_queue_status ON email_queue(status, next_attempt_at)",
    "CREATE INDEX IF NOT EXISTS idx_customer_preferences_email ON customer_preferences(email_address)",
    "ALTER TABLE shipments ADD COLUMN shipper_rate REAL",
    "ALTER TABLE shipments ADD COLUMN carrier_rate REAL",
    "ALTER TABLE shipments ADD COLUMN shipper_company TEXT",
    "ALTER TABLE shipments ADD COLUMN carrier_company TEXT",
    "ALTER TABLE shipments ADD COLUMN carrier_mc_number TEXT",
    "ALTER TABLE shipments ADD COLUMN source_blast_id INTEGER",
    "ALTER TABLE shipments ADD COLUMN equipment_type TEXT DEFAULT 'dry_van'",
    "ALTER TABLE shipments ADD COLUMN commodity TEXT",
    "ALTER TABLE shipments ADD COLUMN special_instructions TEXT",
    "UPDATE shipments SET status = 'quote' WHERE status = 'planned'",
    // Carrier onboarding columns
    "ALTER TABLE carrier_contacts ADD COLUMN mc_number TEXT",
    "ALTER TABLE carrier_contacts ADD COLUMN dot_number TEXT",
    "ALTER TABLE carrier_contacts ADD COLUMN insurance_provider TEXT",
    "ALTER TABLE carrier_contacts ADD COLUMN insurance_policy_number TEXT",
    "ALTER TABLE carrier_contacts ADD COLUMN insurance_expiry TEXT",
    "ALTER TABLE carrier_contacts ADD COLUMN onboarding_token TEXT",
    "ALTER TABLE carrier_contacts ADD COLUMN onboarding_token_expiry TEXT",
    "ALTER TABLE carrier_contacts ADD COLUMN onboarding_status TEXT DEFAULT 'pending'",
    "ALTER TABLE carrier_contacts ADD COLUMN w9_on_file INTEGER DEFAULT 0",
    "ALTER TABLE carrier_contacts ADD COLUMN insurance_on_file INTEGER DEFAULT 0",
    "ALTER TABLE carrier_contacts ADD COLUMN authority_on_file INTEGER DEFAULT 0",
    // FMCSA verification columns
    "ALTER TABLE carrier_contacts ADD COLUMN fmcsa_verified INTEGER DEFAULT 0",
    "ALTER TABLE carrier_contacts ADD COLUMN fmcsa_operating_status TEXT",
    "ALTER TABLE carrier_contacts ADD COLUMN fmcsa_legal_name TEXT",
    "ALTER TABLE carrier_contacts ADD COLUMN fmcsa_verified_at TEXT",
    // Customer portal columns
    "ALTER TABLE customer_preferences ADD COLUMN portal_token TEXT",
    "ALTER TABLE customer_preferences ADD COLUMN portal_token_expiry TEXT",
    "ALTER TABLE customer_preferences ADD COLUMN portal_enabled INTEGER DEFAULT 0",
  ];
  for (const sql of alterStatements) {
    try { db.exec(sql); } catch { /* column already exists */ }
  }

  // Seed default lane if none exist
  const count = db.prepare('SELECT COUNT(*) as count FROM lanes').get() as { count: number };
  if (count.count === 0) {
    db.prepare(
      'INSERT INTO lanes (origin_zip, origin_city, dest_zip, dest_city, shipment_type, default_items) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(
      DEFAULT_LANE.originZip,
      DEFAULT_LANE.originCity,
      DEFAULT_LANE.destZip,
      DEFAULT_LANE.destCity,
      DEFAULT_LANE.shipmentType,
      JSON.stringify([DEFAULT_LTL_ITEM])
    );
  }

  // Seed default settings
  const settingsCount = db.prepare('SELECT COUNT(*) as count FROM settings').get() as { count: number };
  if (settingsCount.count === 0) {
    const insertSetting = db.prepare(
      'INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)'
    );
    insertSetting.run('cron_enabled', 'true');
    insertSetting.run('morning_rate_shop_time', '06:00');
    insertSetting.run('notification_email', '');
    insertSetting.run('slack_webhook_url', '');
    insertSetting.run('imap_host', '');
    insertSetting.run('imap_port', '993');
    insertSetting.run('imap_user', '');
    insertSetting.run('imap_pass', '');
    insertSetting.run('email_agent_enabled', 'false');
    insertSetting.run('attachment_storage_path', './data/attachments');
    insertSetting.run('email_signature_name', '');
    insertSetting.run('email_signature_company', '');
    insertSetting.run('email_signature_phone', '');
    insertSetting.run('email_signature_logo_url', '');
    insertSetting.run('max_claude_rpm', '20');
    insertSetting.run('max_concurrent_classify', '3');
    insertSetting.run('auto_respond_enabled', 'false');
    insertSetting.run('escalation_confidence_threshold', '0.4');
    insertSetting.run('email_sync_start_date', new Date().toISOString().split('T')[0]);
    insertSetting.run('email_provider', ''); // 'gmail' | 'outlook' | 'imap' | ''
    insertSetting.run('google_client_id', '');
    insertSetting.run('google_client_secret', '');
    insertSetting.run('gmail_access_token', '');
    insertSetting.run('gmail_refresh_token', '');
    insertSetting.run('gmail_email', '');
    insertSetting.run('microsoft_client_id', '');
    insertSetting.run('microsoft_client_secret', '');
    insertSetting.run('outlook_access_token', '');
    insertSetting.run('outlook_refresh_token', '');
    insertSetting.run('outlook_email', '');
    insertSetting.run('onboarding_completed', 'false');
    insertSetting.run('blast_acknowledgment_enabled', 'true');
    insertSetting.run('blast_response_deadline_hours', '2');
    insertSetting.run('carrier_follow_up_hours', '2');
    insertSetting.run('shipper_follow_up_hours', '2');
    insertSetting.run('auto_blast_on_rfq', 'true');
  }

  // Ensure company/document settings exist (idempotent for existing DBs)
  const ensureSetting = db.prepare(
    'INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)'
  );
  ensureSetting.run('company_address', '');
  ensureSetting.run('company_city_state_zip', '');
  ensureSetting.run('company_tax_id', '');
  ensureSetting.run('invoice_number_sequence', '1000');
  ensureSetting.run('invoice_payment_terms', 'Net 30');
  ensureSetting.run('invoice_payment_instructions', '');
  ensureSetting.run('app_password', '');
  ensureSetting.run('fmcsa_web_key', '');
}
