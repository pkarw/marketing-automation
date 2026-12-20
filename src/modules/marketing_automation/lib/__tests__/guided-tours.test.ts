import { tourAnchors } from '../../tour-anchors'
import { guidedTours } from '../../guided-tours'
import { tourAnchorDefinitionSchema } from '@open-mercato/shared/lib/guided-tours/registry'
import { guidedTourSchema } from '@open-mercato/shared/lib/guided-tours/tour-definition'

describe('guided tours contract', () => {
  test('declares 23 unique anchors that match the schema', () => {
    expect(tourAnchors).toHaveLength(23)
    const ids = new Set(tourAnchors.map((anchor) => anchor.id))
    expect(ids.size).toBe(23)
    for (const anchor of tourAnchors) {
      expect(() => tourAnchorDefinitionSchema.parse(anchor)).not.toThrow()
    }
  })

  test('declares 5 tours and 23 steps with autoStart false', () => {
    expect(guidedTours).toHaveLength(5)
    expect(guidedTours.reduce((sum, tour) => sum + tour.steps.length, 0)).toBe(23)
    const anchors = new Set(tourAnchors.map((anchor) => anchor.id))
    for (const tour of guidedTours) {
      expect(tour.autoStart).toBe(false)
      expect(() => guidedTourSchema.parse(tour)).not.toThrow()
      for (const step of tour.steps) {
        expect(anchors.has(step.anchor)).toBe(true)
      }
    }
  })
})
