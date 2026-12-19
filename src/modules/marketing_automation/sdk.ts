export {
  registerMarketingStep,
  registerEmailBlock,
  registerChannelProvider,
  registerSegmentSource,
} from './lib/sdk/registry.js'

export type {
  CustomEmailBlockSpec,
  MarketingChannelProvider,
  SegmentDataSourceSpec,
  RegisteredStep,
} from './lib/sdk/registry.js'

export type { StepHandler } from './lib/engine/registry.js'
