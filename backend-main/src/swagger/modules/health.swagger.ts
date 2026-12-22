import { SwaggerModule } from "../swagger.types"

export const healthSwagger: SwaggerModule = {
  paths: {
    "/health": {
      get: {
        tags: ["Health"],
        summary: "Vérifier l'état de l'API et de la base de données",
        responses: {
          "200": { description: "L'API répond et MongoDB est connecté" },
          "503": { description: "MongoDB n'est pas connecté" },
        },
      },
    },
  },
  definitions: {},
}
