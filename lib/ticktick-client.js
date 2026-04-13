const BASE_URL = "https://api.ticktick.com/open/v1";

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
      const text = await res.text();
      throw new Error(`TickTick API ${res.status}: ${text}`);
    }
    if (res.status === 204) return null;
    return res.json();
  }

  async listProjects() {
    return this.request("GET", "/project");
  }

  async getProject(projectId) {
    return this.request("GET", `/project/${projectId}`);
  }

  async getProjectWithData(projectId) {
    return this.request("GET", `/project/${projectId}/data`);
  }

  async createTask(task) {
    return this.request("POST", "/task", task);
  }

  async updateTask(taskId, projectId, updates) {
    return this.request("POST", `/task/${taskId}`, {
      ...updates,
      id: taskId,
      projectId,
    });
  }

  async completeTask(taskId, projectId) {
    return this.request(
      "POST",
      `/project/${projectId}/task/${taskId}/complete`
    );
  }

  async deleteTask(taskId, projectId) {
    return this.request(
      "DELETE",
      `/project/${projectId}/task/${taskId}`
    );
  }

  async getTask(taskId, projectId) {
    return this.request("GET", `/project/${projectId}/task/${taskId}`);
  }

  async getAllTasks() {
    const projects = await this.listProjects();
    const allTasks = [];
    for (const project of projects) {
      try {
        const data = await this.getProjectWithData(project.id);
        if (data && data.tasks) {
          for (const task of data.tasks) {
            allTasks.push({ ...task, projectName: project.name });
          }
        }
      } catch {
        // skip inaccessible projects
      }
    }
    return allTasks;
  }

  async filterTasks({ startDate, endDate, priority, tags, projectId } = {}) {
    const allTasks = projectId
      ? (await this.getProjectWithData(projectId)).tasks || []
      : await this.getAllTasks();

    return allTasks.filter((task) => {
      if (startDate && task.dueDate && task.dueDate < startDate) return false;
      if (endDate && task.dueDate && task.dueDate > endDate) return false;
      if (priority !== undefined && task.priority !== priority) return false;
      if (tags && tags.length > 0) {
        const taskTags = task.tags || [];
        if (!tags.some((t) => taskTags.includes(t))) return false;
      }
      return true;
    });
  }
}

module.exports = { TickTickClient };
