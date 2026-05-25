# Dispatch MCP

Connects your Dispatch outreach OS to Claude Desktop so Claude can read your live data and take action directly.

## Setup

### 1. Install

```bash
git clone https://github.com/apollobuild/dispatch-mcp.git
cd dispatch-mcp
npm install
```

### 2. Add to Claude Desktop

Open Claude Desktop config:
- **Mac**: `~/Library/Application Support/Claude/claude_desktop_config.json`
- **Windows**: `%APPDATA%\Claude\claude_desktop_config.json`

Add this block:

```json
{
  "mcpServers": {
    "dispatch": {
      "command": "node",
      "args": ["/FULL/PATH/TO/dispatch-mcp/index.js"],
      "env": {
        "DISPATCH_API_URL": "https://kboos-server.railway.app",
        "DISPATCH_TOKEN": "paste-your-jwt-token-here"
      }
    }
  }
}
```

Replace `/FULL/PATH/TO/dispatch-mcp` with the actual path where you cloned it.

### 3. Get your JWT token

Either:
- Open your Dispatch app → open browser DevTools → Application → Local Storage → copy `kboos_token`
- Or use the `login` tool on first use (Claude will ask for email/password once)

### 4. Restart Claude Desktop

Fully quit and reopen. You should see a 🔌 icon in the chat input area.

## What you can ask Claude

```
"List all my campaigns and tell me which ones are underperforming"

"Check my WA Connect sessions — are any disconnected?"

"Create a WA campaign for ZK1 targeting these 5 leads: ..."

"What did my team do in Dispatch today?"

"How much have I spent on Claude AI this month?"

"Get the unread replies and suggest responses for each"

"Prioritize leads in campaign 12 by conversion likelihood"
```

## Tools

| Tool | What it does |
|------|-------------|
| `login` | Authenticate (only needed if no token set) |
| `list_businesses` | All businesses |
| `get_business` | Full business details + brief |
| `create_business` | Add a new business |
| `list_campaigns` | All campaigns with stats |
| `get_campaign_performance` | AI performance analysis |
| `toggle_campaign` | Pause / resume |
| `list_leads` | Leads with filters |
| `update_lead` | Change lead status/score |
| `prioritize_leads` | AI lead scoring |
| `list_wa_sessions` | Connected WA numbers |
| `list_wa_campaigns` | WA Connect campaigns |
| `create_wa_campaign` | New WA campaign |
| `launch_wa_campaign` | Send messages now |
| `send_wa_message` | Test send to one number |
| `generate_wa_sequence` | AI write WA messages |
| `generate_brief` | AI write business brief |
| `suggest_reply` | AI reply suggestion |
| `get_overview` | Dashboard stats |
| `get_spend_summary` | Cost breakdown in RM |
| `get_activity` | Recent activity log |
| `get_replies` | Inbound reply inbox |
