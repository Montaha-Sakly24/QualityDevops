import {
  errorResponses,
  jsonBody,
  jsonResponse,
  pathParam,
} from "../swagger.components"
import { SwaggerModule } from "../swagger.types"

export const sprintSwagger: SwaggerModule = {
  paths: {
    "/api/sprints": {
      post: {
        tags: ["Sprints"],
        summary: "Create a new sprint",
        description: "Create a sprint for a project",
        security: [{ bearerAuth: [] }],
        requestBody: jsonBody("CreateSprintInput"),
        responses: {
          "201": jsonResponse("Sprint created successfully", "SprintResponse"),
          ...errorResponses(400, 401, 403),
        },
      },
    },

    "/api/sprints/project/{projectId}": {
      get: {
        tags: ["Sprints"],
        summary: "Get sprints by project",
        description: "Retrieve all sprints belonging to a project",
        security: [{ bearerAuth: [] }],
        parameters: [pathParam("projectId", "Project ID")],
        responses: {
          "200": jsonResponse("Sprints retrieved successfully", {
                  type: "object",
                  properties: {
                    sprints: {
                      type: "array",
                      items: { $ref: "#/components/schemas/Sprint" },
                    },
                  },
                }),
          ...errorResponses(401, 403),
        },
      },
    },

    "/api/sprints/{id}": {
      get: {
        tags: ["Sprints"],
        summary: "Get sprint by ID",
        description: "Retrieve a sprint by its identifier",
        security: [{ bearerAuth: [] }],
        parameters: [pathParam("id", "Sprint ID")],
        responses: {
          "200": jsonResponse("Sprint found", "SprintResponse"),
          ...errorResponses(401, 403, 404),
        },
      },
      put: {
        tags: ["Sprints"],
        summary: "Update a sprint",
        description: "Update sprint details",
        security: [{ bearerAuth: [] }],
        parameters: [pathParam("id", "Sprint ID")],
        requestBody: jsonBody("UpdateSprintInput"),
        responses: {
          "200": jsonResponse("Sprint updated successfully", "SprintResponse"),
          ...errorResponses(401, 403, 404),
        },
      },
      delete: {
        tags: ["Sprints"],
        summary: "Delete sprint",
        description: "Remove a sprint permanently",
        security: [{ bearerAuth: [] }],
        parameters: [pathParam("id", "Sprint ID")],
        responses: {
          "200": jsonResponse("Sprint deleted successfully", "SuccessResponse"),
          ...errorResponses(401, 403, 404),
        },
      },
    },
  },

  definitions: {
    Sprint: {
      type: "object",
      properties: {
        _id: { type: "string", example: "678abcde9012fd1234567890" },
        projectId: { type: "string", example: "507f1f77bcf86cd799439011" },
        title: { type: "string", example: "Sprint 1" },
        startDate: {
          type: "string",
          format: "date-time",
          example: "2024-01-10T00:00:00.000Z",
        },
        endDate: {
          type: "string",
          format: "date-time",
          example: "2024-01-20T00:00:00.000Z",
        },
        order: { type: "number", example: 1 },
        status: {
          type: "string",
          enum: ["TODO", "IN_PROGRESS", "DONE"],
          example: "TODO",
        },
        createdAt: { type: "string", format: "date-time" },
        updatedAt: { type: "string", format: "date-time" },
      },
    },

    CreateSprintInput: {
      type: "object",
      required: ["title", "startDate", "endDate", "order", "projectId"],
      properties: {
        title: { type: "string", minLength: 1, maxLength: 100 },
        startDate: { type: "string", format: "date-time" },
        endDate: { type: "string", format: "date-time" },
        order: { type: "number", example: 1 },
        projectId: { type: "string" },
      },
    },

    UpdateSprintInput: {
      type: "object",
      properties: {
        title: { type: "string", minLength: 1, maxLength: 100 },
        startDate: { type: "string", format: "date-time" },
        endDate: { type: "string", format: "date-time" },
        order: { type: "number", example: 1 },
        status: { type: "string", enum: ["TODO", "IN_PROGRESS", "DONE"] },
      },
    },

    SprintResponse: {
      type: "object",
      properties: {
        success: { type: "boolean", example: true },
        data: { $ref: "#/components/schemas/Sprint" },
      },
    },

    SuccessResponse: {
      type: "object",
      properties: {
        success: { type: "boolean", example: true },
        message: {
          type: "string",
          example: "Operation completed successfully",
        },
      },
    },
  },
}
