import React, { useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ThemeProvider } from '~ui/contexts/ThemeContext'
import { SheetOverlay } from '~ui/src/components/Overlay/overlays'
import { DriverTips } from '~ui/src/components/DriverTips'
import { ProfessionalFilter } from '~ui/src/components/ProfessionalFilter'
import { PreorderDateTimeSteps } from '~ui/src/components/PreorderDateTimeSteps'
import { Messages } from '~ui/src/components/Messages'
import { BusinessTypes } from '~ui/src/components/BusinessTypes'
import { ApiContext } from '~components/contexts/ApiContext'
import { ConfigContext } from '~components/contexts/ConfigContext'
import { OrderContext } from '~components/contexts/OrderContext'
import { SessionContext } from '~components/contexts/SessionContext'
import { UtilsContext } from '~components/contexts/UtilsContext'
import { WebsocketContext } from '~components/contexts/WebsocketContext'
import { LanguageContext } from '~components/contexts/LanguageContext'
import { buildAppTheme } from '~/utils/appTheme'
import { THEME_ENVELOPES } from '~ui/src/design-system/preview/themes'

const types = [
  { id: null, name: 'All', enabled: true },
  { id: 3, name: 'Pharmacy', enabled: true }
]

const messages = { loading: false, messages: [] }
const order = { id: 1, status: 3, business: { name: 'Corner Store' }, driver: { name: 'Sample Driver' } }
const socket = { on () {}, off () {} }
const utils = { parseDate: () => 'Nov 20', parseTime: () => '11:00', parsePrice: String }
const translate = (key, fallback) => key === 'CUSTOMER_MESSAGE_1' ? 'On my way' : fallback ?? key

const MessageScene = () => {
  const [participant, setParticipant] = useState({ business: true, driver: false })
  return <Messages orderId={order.id} order={order} messages={messages} messagesToShow={messages} onMessages={setParticipant} onClose={() => {}} standalone {...participant} />
}

const tipOptions = [0, 10, 20]
const TipsScene = () => {
  const [tip, setTip] = useState(0)
  return <DriverTips useOrderContext={false} driverTip={tip} driverTipsOptions={tipOptions} isDriverTipUseCustom handlerChangeDriverOption={setTip} />
}

// The consumer sees the new persisted value only after a test releases the
// corresponding response. Tests can release requests in any order.
const useDeferredWrites = (initial) => {
  const [saved, setSaved] = useState(initial)
  const pending = useRef([])
  window.reviewWrites = {
    values: () => pending.current.map(({ value }) => value),
    complete: (index) => {
      const request = pending.current[index]
      if (!request) return false
      request.resolve()
      return true
    }
  }
  const write = (value) => new Promise(resolve => pending.current.push({ value, resolve })).then(() => setSaved(value))
  return [saved, write]
}

const DeferredTipsScene = () => {
  const [saved, write] = useDeferredWrites(0)
  const cart = { driver_tip_rate: saved }
  return (
    <OrderContext.Provider value={[{ carts: { 'businessId:1': cart } }, { changeDriverTip: (_id, value) => write(value) }]}>
      <DriverTips businessId={1} cart={cart} driverTip={saved} driverTipsOptions={tipOptions} isDriverTipUseCustom />
      <output data-testid='saved-value'>{saved}</output>
    </OrderContext.Provider>
  )
}

const TipsSheetScene = () => {
  const [open, setOpen] = useState(true)
  return (
    <SheetOverlay open={open} onClose={() => setOpen(false)} title='Your cart' side='right'>
      <TipsScene />
    </SheetOverlay>
  )
}

const date = '2026-11-20'
const timeList = ['09:00', '09:30', '10:00'].map(value => ({ value, text: value }))
const TimePicker = ({ time, onTimeChange, additionalSlot = false }) => (
  <PreorderDateTimeSteps
    datesList={[date]}
    dateSelected={date}
    timeSelected={time}
    timeList={additionalSlot ? [...timeList, { value: '10:30', text: '10:30' }] : timeList}
    maxDays={1}
    isEnabled
    isProfessional
    business={{ id: 1 }}
    handleChangeDate={() => {}}
    handleChangeTime={onTimeChange}
    getMomentTime={value => value}
    isBusyTime={(_business, value) => value === '09:30'}
    formatTimeDisplay={(text = '') => ({ hours: text.slice(0, 2), minutes: text.slice(3) })}
  />
)

const TimeScene = () => {
  const [time, setTime] = useState('09:00')
  return <TimePicker time={time} onTimeChange={setTime} />
}

const DeferredTimeScene = () => {
  const [saved, write] = useDeferredWrites('09:00')
  return (
    <>
      <TimePicker time={saved} onTimeChange={write} additionalSlot />
      <output data-testid='saved-value'>{saved}</output>
    </>
  )
}

const ProfessionalsScene = () => {
  const [selection, setSelection] = useState({ id: 1 })
  const [changes, setChanges] = useState(0)
  return (
    <>
      <ProfessionalFilter
        professionals={[]}
        professionalSelected={selection}
        handleChangeProfessionalSelected={next => {
          setSelection(next)
          setChanges(previous => previous + 1)
        }}
      />
      <output data-testid='professional-changes'>{changes}</output>
    </>
  )
}

const compactTypes = [
  { id: 1, name: 'A', enabled: true },
  { id: 2, name: 'Z', enabled: true }
]
const longCompactTypes = [
  compactTypes[0],
  ...Array.from({ length: 60 }, (_, index) => ({ id: index + 3, name: 'B', enabled: true })),
  compactTypes[1]
]
const compactBusinessTypes = (businessTypes) => () => <BusinessTypes businessTypes={businessTypes} handleChangeBusinessType={() => {}} />

const scenes = {
  messages: MessageScene,
  compactTypes: compactBusinessTypes(compactTypes),
  longCompactTypes: compactBusinessTypes(longCompactTypes),
  professionals: ProfessionalsScene,
  tips: TipsScene,
  tipsSheet: TipsSheetScene,
  time: TimeScene,
  deferredTips: DeferredTipsScene,
  deferredTime: DeferredTimeScene,
  businessTypes: () => <BusinessTypes businessTypes={types} handleChangeBusinessType={() => {}} />
}

window.mountReview = ({ themeId, rtl, surface }) => {
  const envelope = structuredClone(THEME_ENVELOPES[themeId])
  envelope.values.components ??= {}
  const component = envelope.values.components.business_types ??= {}
  component.base = { ...component.base, layout: 'pills_image' }
  component.slots = { ...component.slots, pill: { component: 'chip', size: 'sm' } }
  envelope.values.tokens ??= {}
  envelope.values.tokens.motion_style = { ...envelope.values.tokens.motion_style, enabled: true }
  for (const name of ['choice', 'chip']) {
    const component = envelope.values.components[name] ??= {}
    component.base = { ...component.base, animated: true, speed: 160 }
  }
  if (surface === 'compactTypes' || surface === 'longCompactTypes') {
    component.base.pill_image_size = 16
    envelope.values.tokens.focus_ring = { ...envelope.values.tokens.focus_ring, width: 'thin', offset: 'none' }
    const chip = envelope.values.components.chip
    chip.base.gap = 0
    chip.sizes = { ...chip.sizes, sm: { ...chip.sizes?.sm, padding_x: 0 } }
  }
  envelope.values.visibility = { ...envelope.values.visibility, 'messages.quick_messages': true }
  const Scene = scenes[surface ?? 'businessTypes']
  const theme = buildAppTheme(null, envelope)
  const root = document.body.appendChild(document.createElement('main'))
  // BusinessTypes lives inside the page's horizontal padding. Leave the
  // original viewport in charge of focus and pointer clipping.
  root.style.padding = '24px'
  createRoot(root).render(
    <ThemeProvider theme={theme} direction={rtl ? 'rtl' : 'ltr'}>
      <ApiContext.Provider value={[{}]}>
        <ConfigContext.Provider value={[{ configs: {} }]}>
          <OrderContext.Provider value={[{}, {}]}>
            <SessionContext.Provider value={[{ user: { id: 1 } }]}>
              <UtilsContext.Provider value={[utils]}>
                <LanguageContext.Provider value={[{}, translate]}>
                  <WebsocketContext.Provider value={socket}>
                    {(surface === 'tips' || surface === 'time') && <button type='button'>Before</button>}
                    <Scene />
                    {(surface === 'tips' || surface === 'time') && <button type='button'>After</button>}
                  </WebsocketContext.Provider>
                </LanguageContext.Provider>
              </UtilsContext.Provider>
            </SessionContext.Provider>
          </OrderContext.Provider>
        </ConfigContext.Provider>
      </ApiContext.Provider>
    </ThemeProvider>
  )
}
