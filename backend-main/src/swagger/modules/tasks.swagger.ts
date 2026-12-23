import {
  errorResponses,
  jsonBody,
  jsonResponse,
  pathParam,
} from "../swagger.components"
import { SwaggerModule } from "../swagger.types"

export const tasksSwagger: SwaggerModule = {
  paths: {
    "/api/tasks": {
      post: {
        tags: ["Tasks"],
        summary: "Créer une tâche",
        description:
          "Permet à l'étudiant de créer une tâche dans une user story.",
        security: [{ bearerAuth: [] }],
        requestBody: jsonBody("CreateTaskInput"),
        responses: {
          "201": jsonResponse("Tâche créée avec succès", "TaskResponse"),
          "400": {
            description: "Requête invalide (erreurs Zod ou règles métier)",
          },
          "403": {
            description: "Seul l'étudiant du projet peut créer une tâche",
          },
          ...errorResponses(401, 404),
        },
      },
    },

    "/api/tasks/userStory/{userStoryId}": {
      get: {
        tags: ["Tasks"],
        summary: "Récupérer les tâches d'une user story",
        security: [{ bearerAuth: [] }],
        parameters: [pathParam("userStoryId")],
        responses: {
          "200": jsonResponse("Liste des tâches", "TasksListResponse"),
          ...errorResponses(401, 404),
        },
      },
    },

    "/api/tasks/{id}": {
      get: {
        tags: ["Tasks"],
        summary: "Obtenir une tâche par ID",
        security: [{ bearerAuth: [] }],
        parameters: [pathParam("id")],
        responses: {
          "200": jsonResponse("Tâche trouvée", "TaskResponse"),
          ...errorResponses(401, 403, 404),
        },
      },

      put: {
        tags: ["Tasks"],
        summary: "Modifier une tâche",
        description: "Permet de modifier tous les champs sauf le statut.",
        security: [{ bearerAuth: [] }],
        parameters: [pathParam("id")],
        requestBody: jsonBody("UpdateTaskInput"),
        responses: {
          "200": jsonResponse("Tâche mise à jour", "TaskResponse"),
          ...errorResponses(400, 401, 403, 404),
        },
      },

      delete: {
        tags: ["Tasks"],
        summary: "Supprimer une tâche",
        security: [{ bearerAuth: [] }],
        parameters: [pathParam("id")],
        responses: {
          "200": jsonResponse("Tâche supprimée", "SuccessResponse"),
          ...errorResponses(401, 403, 404),
        },
      },
    },

    "/api/tasks/{id}/status": {
      patch: {
        tags: ["Tasks"],
        summary: "Changer le statut d'une tâche",
        security: [{ bearerAuth: [] }],
        parameters: [pathParam("id")],
        requestBody: jsonBody("UpdateTaskStatusInput"),
        responses: {
          "200": jsonResponse(
            "Statut mis à jour + historique enregistré",
            "TaskResponse",
          ),
          "400": { description: "Statut invalide ou déjà appliqué" },
          ...errorResponses(401, 403, 404),
        },
      },
    },
  },

  definitions: {
    Task: {
      type: "object",
      properties: {
        _id: { type: "string" },
        title: { type: "string" },
        description: { type: "string" },
        estimatedHours: { type: "number" },
        status: {
          type: "string",
          enum: ["TODO", "INPROGRESS", "STANDBY", "DONE"],
        },
        assignedId: { $ref: "#/components/schemas/User" },
        userStoryId: {
          type: "object",
          properties: {
            _id: { type: "string" },
            title: { type: "string" },
          },
        },
        createdAt: { type: "string" },
        updatedAt: { type: "string" },
      },
    },

    CreateTaskInput: {
      type: "object",
      required: ["title", "userStoryId"],
      properties: {
        title: { type: "string", example: "Créer la page Login" },
        description: { type: "string", example: "UI + logique" },
        userStoryId: { type: "string", example: "69262d8e999a691ae1700d45" },
        estimatedHours: { type: "number", example: 5 },
        assignedId: { type: "string", example: "69262d8e999a691ae1700d3d" },
      },
    },

    UpdateTaskInput: {
      type: "object",
      properties: {
        title: { type: "string" },
        description: { type: "string" },
        estimatedHours: { type: "number" },
        assignedId: { type: "string" },
      },
    },

    UpdateTaskStatusInput: {
      type: "object",
      required: ["status"],
      properties: {
        status: {
          type: "string",
          enum: ["TODO", "INPROGRESS", "STANDBY", "DONE"],
        },
      },
    },

    TaskResponse: {
      type: "object",
      properties: {
        data: { $ref: "#/components/schemas/Task" },
      },
    },

    TasksListResponse: {
      type: "object",
      properties: {
        data: {
          type: "array",
          items: { $ref: "#/components/schemas/Task" },
        },
      },
    },

    SuccessResponse: {
      type: "object",
      properties: {
        success: { type: "boolean", example: true },
        message: { type: "string" },
      },
    },
  },
}
