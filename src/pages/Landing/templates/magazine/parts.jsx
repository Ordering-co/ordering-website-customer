import React from 'react'
import { useTheme } from 'styled-components'
import { useLanguage } from '~components/contexts/LanguageContext'
import { Dot } from '~ui/src/design-system/components/Dot'
import { Native, Plate, FitBox, Status } from './styles'
import { fitName, headingFont, isNativeOnly, nativeLang, splitNative, trackingEm } from './facts'
import { useLocale, useMagazineSetting } from './useMagazine'

/** The vars the fitted text reads (`--k-wide`, `--k-narrow`, in cqi) for a fit from facts.js. */
export const fitVars = (fit) => ({ '--k-wide': fit.wide.k, '--k-narrow': fit.narrow.k })

/**
 * The words of a fitted text with the breaks of each layout as `<br>`: the desktop's show on a wide container, the
 * phone's on a narrow one (styles.js decides which, with a container query).
 */
export const FitWords = ({ fit }) => fit.words.map((word, index) => (
  <React.Fragment key={index}>
    {word}
    {index < fit.words.length - 1 && (
      <>
        {' '}
        {fit.wide.breaks.includes(index) && <br data-for='wide' />}
        {fit.narrow.breaks.includes(index) && <br data-for='narrow' />}
      </>
    )}
  </React.Fragment>
))

/**
 * The store's name across the whole measure, in the heading font, set by CSS alone (see FitBox): the Latin part is the
 * line, the native one ("一鍋") is a smaller line under it, horizontal, in its own language when that can be told.
 * It is the page's h1.
 * @param {object} props
 * @param {string} props.name
 */
export const NamePlate = ({ name }) => {
  const locale = useLocale()
  const tracking = trackingEm(useMagazineSetting('magazine_letter_spacing'))
  const { latin, native } = splitNative(name)
  const theme = useTheme()
  const fit = fitName(latin, tracking, undefined, headingFont(theme))
  // a name that is only native ("丼飯屋") is the line itself, in its own language when that can be told
  const lang = nativeLang(isNativeOnly(latin) ? latin : native, locale) || undefined
  return (
    <FitBox>
      <Plate style={fitVars(fit)} data-magazine-plate='' lang={isNativeOnly(latin) ? lang : undefined}>
        <FitWords fit={fit} />
        {native && <>{' '}<Native lang={lang}>{native}</Native></>}
      </Plate>
    </FitBox>
  )
}

/** "Open now until 01:45", with the state's dot; `small` for a quiet line. Nothing without a status. */
export const StatusLine = ({ status, small = false }) => {
  if (!status) return null
  return (
    <Status data-small={small || undefined}>
      <Dot color={status.open ? 'success' : 'danger'} />
      <span><b>{status.text}</b>{status.detail ? `${status.open ? ' ' : ', '}${status.detail}` : ''}</span>
    </Status>
  )
}

/** The first letter in capitals, as the language writes them. */
export const useCapital = () => {
  const locale = useLocale()
  return (text) => (text ? text.charAt(0).toLocaleUpperCase(locale) + text.slice(1) : '')
}

/** A short text of the page: the key's translation with its `_name_` parameters filled in. */
export const useText = () => {
  const [, t] = useLanguage()
  return (key, fallback, params = {}) => Object.entries(params).reduce((text, [name, value]) => text.replace(`_${name}_`, () => String(value)), t(key, fallback))
}
