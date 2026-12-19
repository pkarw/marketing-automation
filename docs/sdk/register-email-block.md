# Register a custom email block

```ts
import { registerEmailBlock } from '@piotrkarwatka/marketing-automation/sdk'

registerEmailBlock({
  type: 'custom:booking:reservation_card',
  label: 'Hotel reservation card',
  version: '1.4.0',
  packageName: '@agency/om-booking',
  render(props) {
    return `<p>${String(props.title ?? 'Reservation')}</p>`
  },
})
```

Custom HTML is sanitized before it is compiled into the message. If the package is later removed, Email Studio shows a missing-extension placeholder instead of failing the template.
