import {
  SwaggerParameter,
  SwaggerRequestBody,
  SwaggerResponse,
  SwaggerResponses,
  SwaggerSchema,
} from "./swagger.types"

// Blocs communs à tous les modules Swagger : les modifier ici les change partout.

// Publiées dans components.responses par swagger.manager.ts.
export const commonResponses: SwaggerResponses = {
  "400": { description: "Requête invalide" },
  "401": { description: "Non authentifié" },
  "403": { description: "Accès refusé" },
  "404": { description: "Ressource introuvable" },
  "500": { description: "Erreur interne du serveur" },
}

// errorResponses(401, 404) renvoie les deux réponses, sous forme de liens vers commonResponses.
export const errorResponses = (
  ...codes: (400 | 401 | 403 | 404 | 500)[]
): SwaggerResponses =>
  Object.fromEntries(
    codes.map((code) => [code, { $ref: `#/components/responses/${code}` }]),
  )

// Un schéma se donne par son nom, ou en entier s'il n'est utilisé qu'une fois.
const jsonContent = (schema: string | SwaggerSchema) => ({
  "application/json": {
    schema:
      typeof schema === "string"
        ? { $ref: `#/components/schemas/${schema}` }
        : schema,
  },
})

export const jsonResponse = (
  description: string,
  schema: string | SwaggerSchema,
): SwaggerResponse => ({ description, content: jsonContent(schema) })

export const jsonBody = (
  schema: string | SwaggerSchema,
): SwaggerRequestBody => ({ required: true, content: jsonContent(schema) })

export const pathParam = (
  name: string,
  description?: string,
): SwaggerParameter => ({
  name,
  in: "path",
  required: true,
  schema: { type: "string" },
  description,
})
