const BASE_URL = "https://api.ticktick.com/open/v1";

const ID_PATTERN = /^[a-zA-Z0-9_-]{1,128}$/;

/**
 * Validate that an ID is safe for URL path interpolation.
 * @param {string} id
 * @param {string} name - parameter name for error messages
 */
function validateId(id, name) {
  if (typeof id !== "string" || !ID_PATTERN.test(id)) {
    throw new Error(`Invalid ${name}: must be 1-128 alphanumeric, dash, or underscore characters`);
  }
}

class TickTickClient {
  constructor(accessToken) {
    if (!accessToken) {
      throw new Error("TICKTICK_ACCESS_TOKEN is required");
    }
    this.accessToken = accessToken;
  }

  async request(method, path, body) {
    const url = `${BASE_URL}${path}`;
    const options = {
      method,
      headers: {
        Authorization: `Bearer ${this.accessToken}`,
        "Content-Type": "application/json",
      },
    };
    if (body) {
      options.body = JSON.stringify(body);
    }
    const res = await fetch(url, options);
    if (!res.ok) {
      const status = res.status;
      // Log raw error server-side, return sanitized message to caller
      try {
        const text = await res.text();
        console.error(`TickTick API error ${status}: ${text}`);
      } catch {
        // ignore read failure
      }
      throw new Error(`TickTick API request failed with status ${status}`);
    }
    if (res.status === 204) return null;
    return res.json();
  }

  async listProjects() {
    return this.request("GET", "/project");
  }

  async getProject(projectId) {
    validateId(projectId, "projectId");
    return this.request("GET", `/project/${projectId}`);
  }

  async getProjectWithData(projectId) {
    validateId(projectId, "projectId");
    return this.request("GET", `/project/${projectId}/data`);
  }

  async createTask(task) {
    if (!task || typeof task.title !== "string" || task.title.trim() === "") {
      throw new Error("Task title is required");
    }
    if (task.projectId) {
      validateId(task.projectId, "projectId");
    }
    return this.request("POST", "/task", task);
  }

  async updateTask(taskId, projectId, updates) {
    validateId(taskId, "taskId");
    validateId(projectId, "projectId");
    return this.request("POST", `/task/${taskId}`, {
      ...updates,
      id: taskId,
      projectId,
    });
  }

  async completeTask(taskId, projectId) {
    validateId(taskId, "taskId");
    validateId(projectId, "projectId");
    return this.request(
      "POST",
      `/project/${projectId}/task/${taskId}/complete`
    );
  }

  async deleteTask(taskId, projectId) {
    validateId(taskId, "taskId");
    validateId(projectId, "projectId");
    return this.request(
      "DELETE",
      `/project/${projectId}/task/${taskId}`
    );
  }

  async getTask(taskId, projectId) {
    validateId(taskId, "taskId");
    validateId(projectId, "projectId");
    return this.request("GET", `/project/${projectId}/task/${taskId}`);
  }

  async getAllTasks() {
    const projects = await this.listProjects();
    const allTasks = [];
    const skippedProjects = [];
    for (const project of projects) {
      try {
        const data = await this.getProjectWithData(project.id);
        if (data && data.tasks) {
          for (const task of data.tasks) {
            allTasks.push({ ...task, projectName: project.name });
          }
        }
      } catch (err) {
        skippedProjects.push({ id: project.id, name: project.name, reason: err.message });
      }
    }
    return { tasks: allTasks, skippedProjects };
  }

  async filterTasks({ startDate, endDate, priority, tags, projectId } = {}) {
    if (projectId) {
      validateId(projectId, "projectId");
    }
    let taskList;
    let skippedProjects = [];
    if (projectId) {
      taskList = (await this.getProjectWithData(projectId)).tasks || [];
    } else {
      const result = await this.getAllTasks();
      taskList = result.tasks;
      skippedProjects = result.skippedProjects;
    }

    const filtered = taskList.filter((task) => {
      if (startDate && task.dueDate && task.dueDate < startDate) return false;
      if (endDate && task.dueDate && task.dueDate > endDate) return false;
      if (priority !== undefined && task.priority !== priority) return false;
      if (tags && tags.length > 0) {
        const taskTags = task.tags || [];
        if (!tags.some((t) => taskTags.includes(t))) return false;
      }
      return true;
    });
    return { tasks: filtered, skippedProjects };
  }
}

module.exports = { TickTickClient };
