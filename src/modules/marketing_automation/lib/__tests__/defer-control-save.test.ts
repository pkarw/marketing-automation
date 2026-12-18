import { deferControlSave } from '../defer-control-save'

describe('deferControlSave', () => {
  test('does not run during the key event, including its microtasks', async () => {
    jest.useFakeTimers()
    try {
      let ran = false
      deferControlSave(() => { ran = true })
      expect(ran).toBe(false)
      await Promise.resolve()
      expect(ran).toBe(false)
      jest.runAllTimers()
      expect(ran).toBe(true)
    } finally {
      jest.useRealTimers()
    }
  })
})
