import { createHistory, historyPush, historyRedo, historyUndo, HISTORY_LIMIT } from '../history'

describe('canvas history', () => {
  it('groups a push onto a stack and walks it back and forward', () => {
    let history = createHistory('a')
    history = historyPush(history, 'b')
    history = historyPush(history, 'c')
    expect(history.present).toBe('c')
    history = historyUndo(history)
    expect(history.present).toBe('b')
    history = historyRedo(history)
    expect(history.present).toBe('c')
    history = historyPush(history, 'd')
    expect(history.future).toEqual([])
    expect(history.present).toBe('d')
  })

  it('keeps at least the last 50 snapshots', () => {
    let history = createHistory(0)
    for (let index = 1; index <= HISTORY_LIMIT + 10; index += 1) history = historyPush(history, index)
    expect(history.past).toHaveLength(HISTORY_LIMIT)
    expect(history.past[0]).toBe(10)
    expect(history.present).toBe(HISTORY_LIMIT + 10)
  })

  it('does nothing at either end of the stack', () => {
    const history = createHistory('only')
    expect(historyUndo(history)).toBe(history)
    expect(historyRedo(history)).toBe(history)
  })
})
