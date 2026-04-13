const { TickTickClient } = require("../lib/ticktick-client");

const TOOLS = [
  {
    name: "list_projects",
    description: "List all TickTick projects (lists)",
    inputSchema: { type: "object", properties: {} },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "get_all_tasks",
    description: "Get all tasks across all projects. Returns tasks and any skipped projects.",
    inputSchema: { type: "object", properties: {} },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "filter_tasks",
    description: "Filter tasks by date range, priority, tags, or project. Returns matching tasks and any skipped projects.",
    inputSchema: {
      type: "object",
      properties: {
        startDate: { type: "string", description: "ISO date string for range start (e.g. 2025-01-01T00:00:00Z)" },
        endDate: { type: "string", description: "ISO date string for range end (e.g. 2025-12-31T23:59:59Z)" },
        priority: { type: "number", description: "0=none, 1=low, 3=medium, 5=high" },
        tags: { type: "array", items: { type: "string" }, description: "Filter by tags" },
        projectId: { type: "string", description: "Filter to a specific project ID" },
      },
    },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "create_task",
    description: "Create a new task in TickTick",
    inputSchema: {
      type: "object",
      properties: {
        title: { type: "string", description: "Task title (required)" },
        projectId: { type: "string", description: "Project ID to add the task to" },
        content: { type: "string", description: "Task description/content" },
        dueDate: { type: "string", description: "Due date in ISO format (e.g. 2025-06-15T09:00:00Z)" },
        priority: { type: "number", description: "0=none, 1=low, 3=medium, 5=high" },
        tags: { type: "array", items: { type: "string" }, description: "Tags to attach" },
      },
      required: ["title"],
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  },
  {
    name: "complete_task",
    description: "Mark a task as complete",
    inputSchema: {
      type: "object",
      properties: {
        taskId: { type: "string", description: "The task ID to complete" },
        projectId: { type: "string", description: "The project ID the task belongs to" },
      },
      required: ["taskId", "projectId"],
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "update_task",
    description: "Update an existing task's title, content, due date, priority, or tags",
    inputSchema: {
      type: "object",
      properties: {
        taskId: { type: "string", description: "The task ID to update" },
        projectId: { type: "string", description: "The project ID the task belongs to" },
        title: { type: "string", description: "New task title" },
        content: { type: "string", description: "New task description" },
        dueDate: { type: "string", description: "New due date in ISO format" },
        priority: { type: "number", description: "0=none, 1=low, 3=medium, 5=high" },
        tags: { type: "array", items: { type: "string" }, description: "New tags" },
      },
      required: ["taskId", "projectId"],
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "delete_task",
    description: "Permanently delete a task. This cannot be undone.",
    inputSchema: {
      type: "object",
      properties: {
        taskId: { type: "string", description: "The task ID to delete" },
        projectId: { type: "string", description: "The project ID the task belongs to" },
      },
      required: ["taskId", "projectId"],
    },
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "get_task",
    description: "Get details of a specific task by ID",
    inputSchema: {
      type: "object",
      properties: {
        taskId: { type: "string", description: "The task ID to retrieve" },
        projectId: { type: "string", description: "The project ID the task belongs to" },
      },
      required: ["taskId", "projectId"],
    },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
];

function jsonRpcResponse(id, result) {
  return { jsonrpc: "2.0", id, result };
}

function jsonRpcError(id, code, message) {
  return { jsonrpc: "2.0", id, error: { code, message } };
}

async function handleRequest(body) {
  const { method, params, id } = body;

  if (method === "initialize") {
    return jsonRpcResponse(id, {
      protocolVersion: "2025-03-26",
      capabilities: { tools: { listChanged: false } },
      serverInfo: { name: "ticktick-mcp-server", version: "1.0.0" },
    });
  }

  if (method === "notifications/initialized") {
    return null; // notification, no response needed
  }

  if (method === "tools/list") {
    return jsonRpcResponse(id, { tools: TOOLS });
  }

  if (method === "tools/call") {
    const client = new TickTickClient(process.env.TICKTICK_ACCESS_TOKEN);
    const toolName = params.name;
    const args = params.arguments || {};

    try {
      let result;
      switch (toolName) {
        case "list_projects":
          result = await client.listProjects();
          break;
        case "get_all_tasks":
          result = await client.getAllTasks();
          break;
        case "filter_tasks":
          result = await client.filterTasks(args);
          break;
        case "create_task":
          result = await client.createTask(args);
          break;
        case "complete_task":
          result = await client.completeTask(args.taskId, args.projectId);
          break;
        case "update_task": {
          const { taskId, projectId, ...updates } = args;
          result = await client.updateTask(taskId, projectId, updates);
          break;
        }
        case "delete_task":
          result = await client.deleteTask(args.taskId, args.projectId);
          break;
        case "get_task":
          result = await client.getTask(args.taskId, args.projectId);
          break;
        default:
          return jsonRpcError(id, -32601, `Unknown tool: ${toolName}`);
      }
      return jsonRpcResponse(id, {
        content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
      });
    } catch (err) {
      return jsonRpcResponse(id, {
        content: [{ type: "text", text: `Error: ${err.message}` }],
        isError: true,
      });
    }
  }

  return jsonRpcError(id, -32601, `Method not found: ${method}`);
}

/**
 * Validate the MCP_AUTH_TOKEN on incoming requests.
 * If MCP_AUTH_TOKEN env var is set, require a matching Bearer token.
 */
function authenticateRequest(req) {
  const expectedToken = process.env.MCP_AUTH_TOKEN;
  if (!expectedToken) return true; // no auth configured
  const authHeader = req.headers["authorization"] || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
  return token === expectedToken;
}

function getCorsOrigin() {
  // Allow configuring allowed origin; default to restrictive
  return process.env.MCP_ALLOWED_ORIGIN || "";
}

module.exports = async function handler(req, res) {
  const allowedOrigin = getCorsOrigin();

  // CORS preflight
  if (req.method === "OPTIONS") {
    if (allowedOrigin) {
      res.setHeader("Access-Control-Allow-Origin", allowedOrigin);
    }
    res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
    return res.status(204).end();
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  // Authenticate
  if (!authenticateRequest(req)) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  // Validate Content-Type
  const contentType = req.headers["content-type"] || "";
  if (!contentType.includes("application/json")) {
    return res.status(415).json({ error: "Content-Type must be application/json" });
  }

  if (allowedOrigin) {
    res.setHeader("Access-Control-Allow-Origin", allowedOrigin);
  }

  try {
    const result = await handleRequest(req.body);
    if (result === null) {
      return res.status(204).end();
    }
    return res.status(200).json(result);
  } catch (err) {
    console.error("MCP handler error:", err);
    return res.status(500).json(jsonRpcError(null, -32603, "Internal server error"));
  }
};
