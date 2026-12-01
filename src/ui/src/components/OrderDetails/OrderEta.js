import React, { useEffect, useState } from 'react'
import moment from 'moment'

import { useUtils } from '~components/contexts/UtilsContext'
import { useConfig } from '~components/contexts/ConfigContext'
import { orderDeliveryUtc } from '~/utils/businessTime'
import { getOrderEtaUtc } from './orderEtaUtc'

export { getOrderEtaUtc }

export const OrderEta = (props) => {
  const {
    order,
    outputFormat
  } = props

  const [{ parseDate }] = useUtils()
  const [{ configs }] = useConfig()
  const [estimatedDeliveryTime, setEstimatedDeliveryTime] = useState(null)

  const getEstimatedDeliveryTime = () => {
    const _delivery = orderDeliveryUtc(order)
    // no delivery time without delivery_datetime_utc: delivery_datetime has
    // no zone, so the ETA is not shown rather than made up from it
    if (!_delivery) return setEstimatedDeliveryTime(null)
    if (order?.status === 13) {
      return setEstimatedDeliveryTime(parseDate(_delivery, { outputFormat }))
    }
    const estimatedUtcTime = getOrderEtaUtc(order, moment(), configs)
    setEstimatedDeliveryTime(outputFormat
      ? moment(estimatedUtcTime).local().format(outputFormat)
      : parseDate(estimatedUtcTime, { utc: false }))
  }

  useEffect(() => {
    getEstimatedDeliveryTime()
    const interval = setInterval(() => {
      getEstimatedDeliveryTime()
    }, 1000)
    return () => clearInterval(interval)
  }, [order, outputFormat, configs])

  return (
    <>
      {estimatedDeliveryTime}
    </>
  )
}
