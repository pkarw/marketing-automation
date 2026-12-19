# Register a custom journey step

```ts
import { registerMarketingStep } from '@piotrkarwatka/marketing-automation/sdk'
import { z } from 'zod'

registerMarketingStep({
  type: 'custom:booking:postcard',
  labelKey: 'booking.step.postcard',
  version: '1.0.0',
  packageName: '@agency/om-booking',
  paramsSchema: z.object({ message: z.string() }),
  uiFields: [{ name: 'message', kind: 'textarea', labelKey: 'booking.step.postcard.message', required: true }],
  async execute() {
    return { status: 'done' }
  },
})
```

Registration is idempotent. A thrown error or timeout skips the step instead of stopping the worker.
