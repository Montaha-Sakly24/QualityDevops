import { calculatePercentage } from "../../src/util/helpers/dashboard.helper"

describe("calculatePercentage", () => {
  it("renvoie 0 quand il n'y a aucune tâche, sans diviser par zéro", () => {
    expect(calculatePercentage(0, 0)).toBe(0)
  })

  it("arrondit au pourcentage entier le plus proche", () => {
    expect(calculatePercentage(1, 3)).toBe(33)
    expect(calculatePercentage(2, 3)).toBe(67)
  })
})
