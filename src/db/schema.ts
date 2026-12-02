import {
  pgTable,
  uuid,
  text,
  timestamp,
  boolean,
  integer,
  jsonb,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const users = pgTable(
  "users",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    email: text("email").notNull(),
    name: text("name").notNull(),
    passwordHash: text("password_hash").notNull(),
    avatarUrl: text("avatar_url"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (t) => [uniqueIndex("users_email_idx").on(t.email)]
);

export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    userAgent: text("user_agent"),
    ipAddress: text("ip_address"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("sessions_token_hash_idx").on(t.tokenHash),
    index("sessions_user_id_idx").on(t.userId),
  ]
);

export const passwordResets = pgTable(
  "password_resets",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex("password_resets_token_idx").on(t.tokenHash)]
);

export const workspaces = pgTable(
  "workspaces",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    ownerId: uuid("owner_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    plan: text("plan").default("free").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex("workspaces_slug_idx").on(t.slug)]
);

export const workspaceMembers = pgTable(
  "workspace_members",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: text("role").default("owner").notNull(), // owner | admin | member
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("workspace_members_ws_user_idx").on(t.workspaceId, t.userId),
  ]
);

export const instagramConnections = pgTable(
  "instagram_connections",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    igUserId: text("ig_user_id").notNull(),
    username: text("username").notNull(),
    name: text("name"),
    accountType: text("account_type").default("BUSINESS").notNull(), // BUSINESS | MEDIA_CREATOR
    profilePictureUrl: text("profile_picture_url"),
    encryptedAccessToken: text("encrypted_access_token").notNull(),
    tokenExpiresAt: timestamp("token_expires_at", { withTimezone: true }),
    permissions: jsonb("permissions").$type<string[]>().default([]).notNull(),
    status: text("status").default("connected").notNull(), // connected | expired | disconnected | error
    isSimulated: boolean("is_simulated").default(false).notNull(),
    lastSyncedAt: timestamp("last_synced_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("ig_conn_ws_ig_user_idx").on(t.workspaceId, t.igUserId),
    index("ig_conn_ig_user_idx").on(t.igUserId),
  ]
);

export const oauthStates = pgTable(
  "oauth_states",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    state: text("state").notNull(),
    redirectAfter: text("redirect_after").default("/dashboard/integrations").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex("oauth_states_state_idx").on(t.state)]
);

export const instagramMedia = pgTable(
  "instagram_media",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    connectionId: uuid("connection_id")
      .notNull()
      .references(() => instagramConnections.id, { onDelete: "cascade" }),
    igMediaId: text("ig_media_id").notNull(),
    mediaType: text("media_type").notNull(), // REELS | VIDEO | IMAGE | CAROUSEL_ALBUM
    mediaProductType: text("media_product_type"), // REELS | FEED
    caption: text("caption"),
    mediaUrl: text("media_url"),
    thumbnailUrl: text("thumbnail_url"),
    permalink: text("permalink"),
    commentsCount: integer("comments_count").default(0),
    likeCount: integer("like_count").default(0),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    syncedAt: timestamp("synced_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("ig_media_conn_media_idx").on(t.connectionId, t.igMediaId),
    index("ig_media_ws_idx").on(t.workspaceId),
  ]
);

export const resources = pgTable(
  "resources",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    fileName: text("file_name").notNull(),
    mimeType: text("mime_type").notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    slug: text("slug").notNull(),
    storageProvider: text("storage_provider").default("database").notNull(), // supabase | external | database
    storagePath: text("storage_path"),
    externalUrl: text("external_url"),
    fileContentBase64: text("file_content_base64"),
    accessType: text("access_type").default("public").notNull(), // public | tracked
    downloadCount: integer("download_count").default(0).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (t) => [
    uniqueIndex("resources_slug_idx").on(t.slug),
    index("resources_ws_idx").on(t.workspaceId),
  ]
);

export const automations = pgTable(
  "automations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    connectionId: uuid("connection_id")
      .notNull()
      .references(() => instagramConnections.id, { onDelete: "cascade" }),
    mediaId: uuid("media_id").references(() => instagramMedia.id, {
      onDelete: "set null",
    }),
    igMediaId: text("ig_media_id"), // null means all media or DM-only
    name: text("name").notNull(),
    status: text("status").default("draft").notNull(), // draft | active | paused | error | archived
    executionCount: integer("execution_count").default(0).notNull(),
    lastExecutedAt: timestamp("last_executed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (t) => [
    index("automations_ws_status_idx").on(t.workspaceId, t.status),
    index("automations_conn_media_idx").on(t.connectionId, t.igMediaId),
  ]
);

export const automationTriggers = pgTable("automation_triggers", {
  id: uuid("id").defaultRandom().primaryKey(),
  automationId: uuid("automation_id")
    .notNull()
    .references(() => automations.id, { onDelete: "cascade" }),
  triggerType: text("trigger_type").notNull(), // any_comment | keyword_comment | dm_keyword | multi_trigger
  matchMode: text("match_mode").default("contains").notNull(), // exact | contains | whole_word
  logicalOperator: text("logical_operator").default("OR").notNull(), // OR | AND
  caseSensitive: boolean("case_sensitive").default(false).notNull(),
  firstTimeCommenterOnly: boolean("first_time_commenter_only").default(false).notNull(),
  ignoreOwnerComments: boolean("ignore_owner_comments").default(true).notNull(),
  excludedUsernames: jsonb("excluded_usernames").$type<string[]>().default([]).notNull(),
});

export const automationKeywords = pgTable(
  "automation_keywords",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    automationId: uuid("automation_id")
      .notNull()
      .references(() => automations.id, { onDelete: "cascade" }),
    keyword: text("keyword").notNull(),
    resourceId: uuid("resource_id").references(() => resources.id, {
      onDelete: "set null",
    }),
    customDmText: text("custom_dm_text"),
  },
  (t) => [index("automation_keywords_auto_idx").on(t.automationId)]
);

export const automationActions = pgTable("automation_actions", {
  id: uuid("id").defaultRandom().primaryKey(),
  automationId: uuid("automation_id")
    .notNull()
    .references(() => automations.id, { onDelete: "cascade" }),
  publicReplyEnabled: boolean("public_reply_enabled").default(false).notNull(),
  publicReplyTemplates: jsonb("public_reply_templates").$type<string[]>().default([]).notNull(),
  dmMessageText: text("dm_message_text").notNull(),
  dmButtonLabel: text("dm_button_label"),
  dmButtonUrl: text("dm_button_url"),
  resourceIds: jsonb("resource_ids").$type<string[]>().default([]).notNull(),
  fallbackDmText: text("fallback_dm_text"),
  humanHandoffEnabled: boolean("human_handoff_enabled").default(false).notNull(),
});

export const conversations = pgTable(
  "conversations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    connectionId: uuid("connection_id")
      .notNull()
      .references(() => instagramConnections.id, { onDelete: "cascade" }),
    igParticipantId: text("ig_participant_id").notNull(),
    participantUsername: text("participant_username"),
    participantName: text("participant_name"),
    status: text("status").default("open").notNull(), // open | pending | resolved | assigned
    source: text("source").default("webhook").notNull(), // webhook | sync
    unreadCount: integer("unread_count").default(0).notNull(),
    humanHandoff: boolean("human_handoff").default(false).notNull(),
    lastMessagePreview: text("last_message_preview"),
    lastMessageAt: timestamp("last_message_at", { withTimezone: true }).defaultNow().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("conv_conn_participant_idx").on(t.connectionId, t.igParticipantId),
    index("conv_ws_last_msg_idx").on(t.workspaceId, t.lastMessageAt),
  ]
);

export const messages = pgTable(
  "messages",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    conversationId: uuid("conversation_id")
      .notNull()
      .references(() => conversations.id, { onDelete: "cascade" }),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    direction: text("direction").notNull(), // inbound | outbound
    senderType: text("sender_type").notNull(), // user | automation | human
    text: text("text").notNull(),
    externalMessageId: text("external_message_id"),
    resourceId: uuid("resource_id").references(() => resources.id, {
      onDelete: "set null",
    }),
    isHistorical: boolean("is_historical").default(false).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("messages_conv_created_idx").on(t.conversationId, t.createdAt)]
);

export const webhookEvents = pgTable(
  "webhook_events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id").references(() => workspaces.id, {
      onDelete: "set null",
    }),
    externalEventId: text("external_event_id").notNull(),
    igUserId: text("ig_user_id"),
    eventType: text("event_type").notNull(), // comments | messages | message_echoes | unknown
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull(),
    signatureValid: boolean("signature_valid").default(true).notNull(),
    status: text("status").default("pending").notNull(), // pending | processed | ignored | failed
    errorMessage: text("error_message"),
    processedAt: timestamp("processed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("webhook_events_ext_id_idx").on(t.externalEventId),
    index("webhook_events_status_idx").on(t.status),
  ]
);

export const automationExecutions = pgTable(
  "automation_executions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    automationId: uuid("automation_id")
      .notNull()
      .references(() => automations.id, { onDelete: "cascade" }),
    webhookEventId: uuid("webhook_event_id").references(() => webhookEvents.id, {
      onDelete: "set null",
    }),
    triggerType: text("trigger_type").notNull(),
    igActorId: text("ig_actor_id").notNull(),
    igActorUsername: text("ig_actor_username"),
    igMediaId: text("ig_media_id"),
    igCommentId: text("ig_comment_id"),
    inputText: text("input_text"),
    matchedKeyword: text("matched_keyword"),
    publicReplySent: boolean("public_reply_sent").default(false).notNull(),
    dmSent: boolean("dm_sent").default(false).notNull(),
    status: text("status").notNull(), // success | skipped | failed
    errorMessage: text("error_message"),
    isSimulated: boolean("is_simulated").default(false).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("auto_exec_ws_created_idx").on(t.workspaceId, t.createdAt),
    index("auto_exec_auto_actor_idx").on(t.automationId, t.igActorId),
  ]
);

export const linkClicks = pgTable(
  "link_clicks",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    resourceId: uuid("resource_id")
      .notNull()
      .references(() => resources.id, { onDelete: "cascade" }),
    automationId: uuid("automation_id").references(() => automations.id, {
      onDelete: "set null",
    }),
    userAgent: text("user_agent"),
    referer: text("referer"),
    clickedAt: timestamp("clicked_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("link_clicks_ws_clicked_idx").on(t.workspaceId, t.clickedAt)]
);

export const activityLogs = pgTable(
  "activity_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    action: text("action").notNull(),
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id"),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().default({}).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("activity_logs_ws_created_idx").on(t.workspaceId, t.createdAt)]
);

export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    body: text("body").notNull(),
    type: text("type").default("info").notNull(), // info | success | warning | error
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("notifications_ws_created_idx").on(t.workspaceId, t.createdAt)]
);

export const jobQueue = pgTable(
  "job_queue",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    jobType: text("job_type").notNull(), // process_webhook_event | refresh_token
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull(),
    status: text("status").default("pending").notNull(), // pending | processing | completed | failed
    attempts: integer("attempts").default(0).notNull(),
    maxAttempts: integer("max_attempts").default(3).notNull(),
    lastError: text("last_error"),
    runAt: timestamp("run_at", { withTimezone: true }).defaultNow().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("job_queue_status_run_at_idx").on(t.status, t.runAt)]
);
