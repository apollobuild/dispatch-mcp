#!/usr/bin/env node
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';

const BASE = process.env.DISPATCH_API_URL || 'https://kboos-server.railway.app';
let token = process.env.DISPATCH_TOKEN || '';

async function api(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...options,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText);
    throw new Error(`${res.status} — ${text}`);
  }
  return res.json();
}

function ok(data) {
  return { content: [{ type: 'text', text: typeof data === 'string' ? data : JSON.stringify(data, null, 2) }] };
}

const server = new McpServer({ name: 'dispatch', version: '1.0.0' });

// ── AUTH ─────────────────────────────────────────────────────────────────────

server.tool(
  'login',
  'Authenticate with Dispatch. Call this first if other tools return 401.',
  { email: z.string(), password: z.string() },
  async ({ email, password }) => {
    const data = await api('/auth/login', { method: 'POST', body: { email, password } });
    token = data.token;
    return ok(`Logged in as ${data.user.name} · role: ${data.user.role} · tenantId: ${data.user.tenantId}`);
  }
);

// ── BUSINESSES ───────────────────────────────────────────────────────────────

server.tool(
  'list_businesses',
  'List all businesses in Dispatch with their status, industry, and brief summary.',
  {},
  async () => {
    const data = await api('/businesses');
    const rows = (Array.isArray(data) ? data : data.businesses || []).map(b => ({
      id: b.id, name: b.name, industry: b.industry, status: b.status || 'active',
      color: b.color, hasBrief: !!b.brief && b.brief !== 'none',
    }));
    return ok(rows);
  }
);

server.tool(
  'get_business',
  'Get full details of a specific business including their outreach brief.',
  { id: z.string().describe('Business ID') },
  async ({ id }) => ok(await api(`/businesses/${id}`))
);

server.tool(
  'create_business',
  'Add a new business to Dispatch.',
  {
    name: z.string(),
    industry: z.string(),
    color: z.string().optional().describe('Hex or CSS color, e.g. #3b82f6'),
  },
  async ({ name, industry, color }) => {
    const data = await api('/businesses', { method: 'POST', body: { name, industry, color: color || '#3b82f6' } });
    return ok(`Created business: ${data.name} (id: ${data.id})`);
  }
);

// ── CAMPAIGNS ────────────────────────────────────────────────────────────────

server.tool(
  'list_campaigns',
  'List all outreach campaigns. Shows name, status, leads count, open rate, WA rate.',
  { bizId: z.string().optional().describe('Filter by business ID') },
  async ({ bizId }) => {
    const data = await api(`/campaigns${bizId ? `?bizId=${bizId}` : ''}`);
    const rows = (Array.isArray(data) ? data : data.campaigns || []).map(c => ({
      id: c.id, name: c.name, bizId: c.bizId, status: c.status,
      leads: c.leads, hot: c.hot, openRate: c.open, waRate: c.wa,
      channels: c.channels, tier: c.tier, createdAt: c.createdAt,
    }));
    return ok(rows);
  }
);

server.tool(
  'get_campaign_performance',
  'Get AI-powered performance analysis for a campaign — grade, key insight, and recommended actions.',
  { campaignId: z.number().describe('Campaign ID') },
  async ({ campaignId }) => ok(await api(`/ai/campaign-performance/${campaignId}`))
);

server.tool(
  'toggle_campaign',
  'Pause or resume a campaign.',
  { campaignId: z.number(), action: z.enum(['pause', 'resume']) },
  async ({ campaignId, action }) => {
    const data = await api(`/campaigns/${campaignId}/toggle`, { method: 'PATCH', body: { action } });
    return ok(`Campaign ${campaignId} is now ${data.status}`);
  }
);

// ── LEADS ────────────────────────────────────────────────────────────────────

server.tool(
  'list_leads',
  'List leads for a campaign. Shows name, company, title, status, score, channels.',
  {
    campaignId: z.number().optional(),
    status: z.string().optional().describe('Filter: personalizing, ready, sent, hot, unsubscribed, bounced'),
    limit: z.number().optional().default(50),
  },
  async ({ campaignId, status, limit }) => {
    const params = new URLSearchParams();
    if (campaignId) params.set('campaignId', String(campaignId));
    if (status) params.set('status', status);
    if (limit) params.set('limit', String(limit));
    const data = await api(`/leads?${params}`);
    const rows = (Array.isArray(data) ? data : data.leads || []).map(l => ({
      id: l.id, name: l.name, company: l.company, title: l.title,
      status: l.status, score: l.score, lang: l.lang, channels: l.channels,
      aiScore: l.aiScore, aiPriorityScore: l.aiPriorityScore,
    }));
    return ok(rows);
  }
);

server.tool(
  'update_lead',
  'Update a lead status or details.',
  {
    leadId: z.number(),
    status: z.string().optional(),
    score: z.number().optional(),
    note: z.string().optional(),
  },
  async ({ leadId, ...patch }) => {
    const data = await api(`/leads/${leadId}`, { method: 'PATCH', body: patch });
    return ok(`Lead ${leadId} updated — status: ${data.status}`);
  }
);

server.tool(
  'prioritize_leads',
  'Use AI to score and rank leads in a campaign by conversion likelihood.',
  { campaignId: z.number() },
  async ({ campaignId }) => ok(await api('/ai/prioritize-leads', { method: 'POST', body: { campaignId } }))
);

// ── WHATSAPP CONNECT ─────────────────────────────────────────────────────────

server.tool(
  'list_wa_sessions',
  'List connected WhatsApp numbers — shows label, phone, live status, health score, daily limit.',
  {},
  async () => {
    const data = await api('/openwa/sessions');
    return ok((Array.isArray(data) ? data : []).map(s => ({
      id: s.id, label: s.label, phone: s.phone,
      status: s.liveStatus || s.status, healthScore: s.healthScore,
      sentToday: s.sentToday, dailyLimit: s.dailyLimit,
      warmupEnabled: s.warmupEnabled, warmupWeek: s.warmupWeek,
    })));
  }
);

server.tool(
  'list_wa_campaigns',
  'List WA Connect campaigns — broadcast campaigns sent via your connected WhatsApp numbers.',
  {},
  async () => ok(await api('/openwa/campaigns'))
);

server.tool(
  'create_wa_campaign',
  'Create a new WA Connect campaign with leads and a message sequence.',
  {
    name: z.string(),
    sessionId: z.string().describe('ID of the WhatsApp session to send from'),
    goal: z.string().optional().describe('Campaign goal — used for AI sequence generation'),
    sequence: z.array(z.object({
      day: z.number(),
      label: z.string(),
      message: z.string(),
    })).describe('Array of messages to send'),
    leads: z.array(z.object({
      name: z.string(),
      phone: z.string(),
      company: z.string().optional(),
    })),
    sendLimit: z.number().optional().default(50),
  },
  async (body) => {
    const data = await api('/openwa/campaigns', { method: 'POST', body });
    return ok(`WA campaign "${data.name}" created (id: ${data.id}) with ${data.leads?.length || 0} leads`);
  }
);

server.tool(
  'launch_wa_campaign',
  'Launch a WA Connect campaign — sends messages to pending leads now.',
  { campaignId: z.number() },
  async ({ campaignId }) => {
    const data = await api(`/openwa/campaigns/${campaignId}/launch`, { method: 'POST' });
    const summary = `Sent: ${data.sent} · Failed: ${data.errors?.length || 0} · Remaining limit: ${data.remaining}`;
    if (data.errors?.length > 0) {
      return ok(`${summary}\n\nFirst error: ${data.errors[0]?.error}`);
    }
    return ok(summary);
  }
);

server.tool(
  'send_wa_message',
  'Send a single WhatsApp message to a phone number for testing.',
  {
    sessionId: z.string().describe('WA session ID'),
    phone: z.string().describe('Phone number e.g. 60123456789'),
    message: z.string(),
  },
  async ({ sessionId, phone, message }) => {
    await api('/openwa/send', { method: 'POST', body: { sessionId, phone, message } });
    return ok(`Message sent to ${phone}`);
  }
);

server.tool(
  'generate_wa_sequence',
  'Use AI to generate a WhatsApp message sequence for a campaign goal.',
  {
    goal: z.string().describe('e.g. "Follow up with SME owners about web design services"'),
    steps: z.number().min(1).max(3).default(2),
  },
  async ({ goal, steps }) => ok(await api('/ai/wa-sequence', { method: 'POST', body: { goal, steps } }))
);

// ── AI ───────────────────────────────────────────────────────────────────────

server.tool(
  'generate_brief',
  'Generate an outreach brief for a business using AI — produces email, WhatsApp, voice, and scoring copy.',
  {
    name: z.string().describe('Business name'),
    industry: z.string(),
    service: z.string().describe('What they sell'),
    audience: z.string().describe('Target customer'),
    usps: z.string().describe('Unique selling points'),
    tone: z.string().optional().default('professional but warm'),
    lang: z.string().optional().default('EN'),
  },
  async (body) => ok(await api('/ai/generate-brief', { method: 'POST', body }))
);

server.tool(
  'suggest_reply',
  'Get an AI-suggested reply for an inbound WhatsApp or email message.',
  {
    message: z.string().describe('The incoming message text'),
    senderName: z.string(),
    company: z.string().optional().default(''),
    channel: z.enum(['whatsapp', 'email']).default('whatsapp'),
  },
  async (body) => {
    const data = await api('/ai/suggest-reply', { method: 'POST', body });
    return ok(data.reply || data);
  }
);

// ── ANALYTICS & ACTIVITY ─────────────────────────────────────────────────────

server.tool(
  'get_overview',
  'Get high-level dashboard stats — active campaigns, leads, emails sent, meetings booked.',
  {},
  async () => ok(await api('/analytics/overview'))
);

server.tool(
  'get_spend_summary',
  'Get API usage and cost breakdown — Claude AI, WhatsApp, email, voice, scraper costs in RM.',
  { month: z.string().optional().describe('YYYY-MM format, e.g. 2026-05. Omit for current month.') },
  async ({ month }) => ok(await api(`/wallet/spend-summary${month ? `?month=${month}` : ''}`))
);

server.tool(
  'get_activity',
  'Get recent activity log — what happened in the app over the last N entries.',
  { limit: z.number().optional().default(20) },
  async ({ limit }) => ok(await api(`/activity?limit=${limit}`))
);

server.tool(
  'get_replies',
  'Get inbound reply inbox — messages received from leads via WhatsApp or email.',
  {
    status: z.enum(['unread', 'read', 'handled', 'all']).optional().default('unread'),
    limit: z.number().optional().default(20),
  },
  async ({ status, limit }) => ok(await api(`/replies?status=${status}&limit=${limit}`))
);

// ── START ────────────────────────────────────────────────────────────────────

const transport = new StdioServerTransport();
await server.connect(transport);
