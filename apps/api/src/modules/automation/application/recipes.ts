export type WorkflowGraph = {
  nodes: Array<{
    id: string;
    type: string;
    config?: Record<string, unknown>;
  }>;
  edges: Array<{ from: string; to: string }>;
};

export type BuiltInRecipe = {
  code: string;
  name: string;
  description: string;
  triggerType: string;
  graph: WorkflowGraph;
};

export const BUILT_IN_RECIPES: BuiltInRecipe[] = [
  {
    code: 'post_purchase_journey',
    name: 'Post-purchase journey',
    description: 'Thank-you WhatsApp → review email → referral nudge',
    triggerType: 'CustomerPurchased',
    graph: {
      nodes: [
        { id: 't', type: 'trigger', config: { event: 'CustomerPurchased' } },
        {
          id: 'wa',
          type: 'send_notification',
          config: { channel: 'whatsapp', templateCode: 'post_purchase_thanks' },
        },
        { id: 'd1', type: 'delay', config: { hours: 24 } },
        {
          id: 'em',
          type: 'send_notification',
          config: { channel: 'email', templateCode: 'review_request' },
        },
        { id: 'd2', type: 'delay', config: { hours: 72 } },
        {
          id: 'ref',
          type: 'send_notification',
          config: { channel: 'whatsapp', templateCode: 'referral_invite' },
        },
      ],
      edges: [
        { from: 't', to: 'wa' },
        { from: 'wa', to: 'd1' },
        { from: 'd1', to: 'em' },
        { from: 'em', to: 'd2' },
        { from: 'd2', to: 'ref' },
      ],
    },
  },
  {
    code: 'abandoned_cart_recovery',
    name: 'Abandoned cart recovery',
    description: 'SMS + email recovery sequence',
    triggerType: 'CartAbandoned',
    graph: {
      nodes: [
        { id: 't', type: 'trigger', config: { event: 'CartAbandoned' } },
        {
          id: 'sms',
          type: 'send_notification',
          config: { channel: 'sms', templateCode: 'cart_recovery_sms' },
        },
        { id: 'd', type: 'delay', config: { hours: 12 } },
        {
          id: 'em',
          type: 'send_notification',
          config: { channel: 'email', templateCode: 'cart_recovery_email' },
        },
      ],
      edges: [
        { from: 't', to: 'sms' },
        { from: 'sms', to: 'd' },
        { from: 'd', to: 'em' },
      ],
    },
  },
  {
    code: 'lead_follow_up',
    name: 'Lead follow-up cadence',
    description: 'WhatsApp nudge after lead stage change',
    triggerType: 'LeadStageChanged',
    graph: {
      nodes: [
        { id: 't', type: 'trigger', config: { event: 'LeadStageChanged' } },
        {
          id: 'wa',
          type: 'send_notification',
          config: { channel: 'whatsapp', templateCode: 'lead_follow_up' },
        },
      ],
      edges: [{ from: 't', to: 'wa' }],
    },
  },
  {
    code: 'appointment_reminder',
    name: 'Appointment reminder',
    description: 'T-24h and T-2h reminders',
    triggerType: 'AppointmentBooked',
    graph: {
      nodes: [
        { id: 't', type: 'trigger', config: { event: 'AppointmentBooked' } },
        {
          id: 'r1',
          type: 'send_notification',
          config: { channel: 'sms', templateCode: 'appt_reminder_24h' },
        },
        { id: 'd', type: 'delay', config: { hours: 22 } },
        {
          id: 'r2',
          type: 'send_notification',
          config: { channel: 'whatsapp', templateCode: 'appt_reminder_2h' },
        },
      ],
      edges: [
        { from: 't', to: 'r1' },
        { from: 'r1', to: 'd' },
        { from: 'd', to: 'r2' },
      ],
    },
  },
  {
    code: 'birthday_offer',
    name: 'Birthday / anniversary offer',
    description: 'Celebrate with a coupon WhatsApp',
    triggerType: 'CustomerBirthday',
    graph: {
      nodes: [
        { id: 't', type: 'trigger', config: { event: 'CustomerBirthday' } },
        {
          id: 'wa',
          type: 'send_notification',
          config: { channel: 'whatsapp', templateCode: 'birthday_offer' },
        },
      ],
      edges: [{ from: 't', to: 'wa' }],
    },
  },
  {
    code: 'winback_churn',
    name: 'Win-back for churn risk',
    description: 'Email win-back for inactive buyers',
    triggerType: 'ChurnRiskDetected',
    graph: {
      nodes: [
        { id: 't', type: 'trigger', config: { event: 'ChurnRiskDetected' } },
        {
          id: 'em',
          type: 'send_notification',
          config: { channel: 'email', templateCode: 'winback_offer' },
        },
      ],
      edges: [{ from: 't', to: 'em' }],
    },
  },
  {
    code: 'stock_reorder_alert',
    name: 'Stock reorder alert',
    description: 'Slack ops when stock below reorder',
    triggerType: 'StockBelowReorder',
    graph: {
      nodes: [
        { id: 't', type: 'trigger', config: { event: 'StockBelowReorder' } },
        {
          id: 'sl',
          type: 'send_notification',
          config: { channel: 'slack', templateCode: 'stock_reorder_alert' },
        },
      ],
      edges: [{ from: 't', to: 'sl' }],
    },
  },
  {
    code: 'vip_walkin_notify',
    name: 'High-value walk-in VIP notify',
    description: 'Slack store team on VIP walk-in',
    triggerType: 'VipWalkIn',
    graph: {
      nodes: [
        { id: 't', type: 'trigger', config: { event: 'VipWalkIn' } },
        {
          id: 'sl',
          type: 'send_notification',
          config: { channel: 'slack', templateCode: 'vip_walkin' },
        },
      ],
      edges: [{ from: 't', to: 'sl' }],
    },
  },
  {
    code: 'no_show_recovery',
    name: 'No-show appointment recovery',
    description: 'WhatsApp reschedule after no-show',
    triggerType: 'AppointmentNoShow',
    graph: {
      nodes: [
        { id: 't', type: 'trigger', config: { event: 'AppointmentNoShow' } },
        {
          id: 'wa',
          type: 'send_notification',
          config: { channel: 'whatsapp', templateCode: 'no_show_recovery' },
        },
      ],
      edges: [{ from: 't', to: 'wa' }],
    },
  },
  {
    code: 'shopify_offline_attribution',
    name: 'New Shopify order → offline attribution ping',
    description: 'Internal Slack ping for attribution',
    triggerType: 'OrderSynced',
    graph: {
      nodes: [
        { id: 't', type: 'trigger', config: { event: 'OrderSynced' } },
        {
          id: 'sl',
          type: 'send_notification',
          config: { channel: 'slack', templateCode: 'offline_attribution_ping' },
        },
      ],
      edges: [{ from: 't', to: 'sl' }],
    },
  },
  {
    code: 'negative_review_escalation',
    name: 'Negative review escalation',
    description: 'Slack escalate low ratings',
    triggerType: 'NegativeReview',
    graph: {
      nodes: [
        { id: 't', type: 'trigger', config: { event: 'NegativeReview' } },
        {
          id: 'sl',
          type: 'send_notification',
          config: { channel: 'slack', templateCode: 'negative_review' },
        },
      ],
      edges: [{ from: 't', to: 'sl' }],
    },
  },
  {
    code: 'daily_target_miss',
    name: 'Daily store target miss alert',
    description: 'Slack managers when target missed',
    triggerType: 'StoreTargetMissed',
    graph: {
      nodes: [
        { id: 't', type: 'trigger', config: { event: 'StoreTargetMissed' } },
        {
          id: 'sl',
          type: 'send_notification',
          config: { channel: 'slack', templateCode: 'target_miss_alert' },
        },
      ],
      edges: [{ from: 't', to: 'sl' }],
    },
  },
  {
    code: 'resort_pre_arrival',
    name: 'Resort pre-arrival guest message',
    description: 'WhatsApp pre-arrival for hospitality',
    triggerType: 'ReservationConfirmed',
    graph: {
      nodes: [
        { id: 't', type: 'trigger', config: { event: 'ReservationConfirmed' } },
        {
          id: 'wa',
          type: 'send_notification',
          config: { channel: 'whatsapp', templateCode: 'resort_pre_arrival' },
        },
      ],
      edges: [{ from: 't', to: 'wa' }],
    },
  },
  {
    code: 'resort_post_stay',
    name: 'Resort post-stay review + rebooking',
    description: 'Email review after checkout',
    triggerType: 'ReservationCheckedOut',
    graph: {
      nodes: [
        { id: 't', type: 'trigger', config: { event: 'ReservationCheckedOut' } },
        {
          id: 'em',
          type: 'send_notification',
          config: { channel: 'email', templateCode: 'resort_post_stay' },
        },
      ],
      edges: [{ from: 't', to: 'em' }],
    },
  },
  {
    code: 'salesperson_daily_digest',
    name: 'Salesperson daily digest',
    description: 'Push digest of tasks and targets',
    triggerType: 'DailyDigest',
    graph: {
      nodes: [
        { id: 't', type: 'trigger', config: { event: 'DailyDigest' } },
        {
          id: 'pu',
          type: 'send_notification',
          config: { channel: 'push', templateCode: 'salesperson_digest' },
        },
      ],
      edges: [{ from: 't', to: 'pu' }],
    },
  },
];
