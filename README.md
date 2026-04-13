# TickTick MCP Server

A Model Context Protocol (MCP) server for TickTick, deployed on Vercel.

## Tools

- `list_projects` — List all TickTick projects
- `get_all_tasks` — Fetch all tasks across projects
- `filter_tasks` — Filter by date, priority, tags, project
- `create_task` — Create a new task
- `complete_task` — Mark a task complete
- `update_task` — Update task details
- `delete_task` — Delete a task
- `get_task` — Get a specific task

## Deployment

1. Push to GitHub
2. Deploy to Vercel: `vercel deploy --prod`
3. Set environment variables in Vercel:
   - `TICKTICK_ACCESS_TOKEN` — Your TickTick API access token (required)
   - `MCP_AUTH_TOKEN` — Bearer token to authenticate incoming MCP requests (recommended)
   - `MCP_ALLOWED_ORIGIN` — Allowed CORS origin, e.g. `https://claude.ai` (optional, no CORS headers sent if unset)
4. Add `https://<your-domain>.vercel.app/mcp` as a Claude connector
