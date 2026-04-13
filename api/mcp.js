const { TickTickClient } = require("../lib/ticktick-client");

const TOOLS = [
  {
    name: "list_projects",
    description: "List all TickTick projects (lists)",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "get_all_tasks",
    description: "Get all tasks across all projects",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "filter_tasks",
    description: "Filter tasks by date range, priority, tags, or project",
    inputSchema: {
      type: "object",
      properties: {
        startDate: { type: "string", description: "ISO date string for range start" },
        endDate: { type: "string", description: "ISO date string for range end" },
        priority: { type: "number", description: "0=none, 1=low, 3=medium, 5=high" },
        tags: { type: "array", items: { type: "string" }, description: "Filter by tags" },
        projectId: { type: "string", description: "Filter to a specific project" },
      },
    },
  },
  {
    name: "create_task",
    description: "Create a new task in TickTick",
    inputSchema: {
      type: "object",
      properties: {
        title: { type: "string", description: "Task title" },
        projectId: { type: "string", description: "Project ID to add the task to" },
        content: { type: "string", description: "Task description/content" },
        dueDate: { type: "string", description: "Due date in ISO format" },
        priority: { type: "number", description: "0=none, 1=low, 3=medium, 5=high" },
        tags: { type: "array", items: { type: "string" } },
      },
      required: ["title"],
    },
  },
  {
    name: "complete_task",
    description: "Mark a task as complete",
    inputSchema: {
      type: "object",
      properties: {
        taskId: { type: "string" },
        projectId: { type: "string" },
      },
      required: ["taskId", "projectId"],
    },
  },
  {
    name: "update_task",
    description: "Update an existing task",
    inputSchema: {
      type: "object",
      properties: {
        taskId: { type: "string" },
        projectId: { type: "string" },
        title: { type: "string" },
        content: { type: "string" },
        dueDate: { type: "string" },
        priority: { type: "number" },
        tags: { type: "array", items: { type: "string" } },
      },
      required: ["taskId", "projectId"],
    },
  },
  {
    name: "delete_task",
    description: "Delete a task",
    inputSchema: {
      type: "object",
      properties: {
        taskId: { type: "string" },
        projectId: { type: "string" },
      },
      required: ["taskId", "projectId"],
    },
  },
  {
    name: "get_task",
    description: "Get details of a specific task",
    inputSchema: {
      type: "object",
      properties: {
        taskId: { type: "string" },
        projectId: { type: "string" },
      },
      required: ["taskId", "projectId"],
    },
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

module.exports = async function handler(req, res) {
  // CORS preflight
  if (req.method === "OPTIONS") {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    return res.status(204).end();
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const result = await handleRequest(req.body);
    if (result === null) {
      return res.status(204).end();
    }
    return res.status(200).json(result);
  } catch (err) {
    return res.status(500).json(jsonRpcError(null, -32603, err.message));
  }
};
