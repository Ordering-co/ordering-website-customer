import React, { useState } from 'react'
import Skeleton from 'react-loading-skeleton'
import 'react-loading-skeleton/dist/skeleton.css'
import { BusinessTypeFilter as BusinessTypeFilterController } from '~components/components/BusinessTypeFilter'
import { useLanguage } from '~components/contexts/LanguageContext'
import { labelFromApi } from '~ui/utils/labelFromApi'
import { Chip } from '~ui/src/design-system/components/Chip'
import { Icon } from '~ui/src/design-system/components/Icon'
import { businessTypeImage, typeInitials } from '~ui/src/components/BusinessTypes'
import { PillImage } from '~ui/src/components/BusinessTypes/styles'
import { themeHidden } from '~/utils/themeVisibility'
import { useTheme } from 'styled-components'
import { themeControlHeight } from '~/utils/themeTokens'
import { TypesList, TypesTitle } from './styles'

// The store types as a column beside the list (from 1024 px; a phone keeps the row of pills of `BusinessTypes`): the
// same controller and the same chips of the theme, one under the other, each with its image or its two initials.
const TypeImage = ({ type, label }) => {
  const src = businessTypeImage(type)
  const [failed, setFailed] = useState(null)
  if (src && failed !== src) {
    return (
      <PillImage className='type-image' aria-hidden='true'>
        <img src={src} alt='' loading='lazy' decoding='async' onError={() => setFailed(src)} />
      </PillImage>
    )
  }
  return (
    <PillImage className='type-image' aria-hidden='true' $placeholder>
      {type?.id === null || type?.id === undefined ? <Icon name='grid' /> : typeInitials(label)}
    </PillImage>
  )
}

// The chips while the types load: as tall as a chip (a column of percent widths would collapse, so each has its own width)
const SKELETON_WIDTHS = ['9em', '7em', '10em', '6em', '8em', '9em', '7em', '10em']

const NearbyTypesUI = ({ typesState, currentTypeSelected, handleChangeBusinessType, hideAllCategory }) => {
  const [, t] = useLanguage()
  const theme = useTheme()
  const chipHeight = themeControlHeight(theme, 'chip', 'md')
  const { loading, error, types } = typesState
  const enabled = !loading && !error && Array.isArray(types) ? types.filter((type) => type.enabled) : []
  if (!loading && !enabled.length) return null

  // without the "All" type the chosen one is a toggle: choosing it again shows every store
  const choose = (id) => handleChangeBusinessType && handleChangeBusinessType(hideAllCategory && id === currentTypeSelected ? null : id)

  return (
    <div data-doc-section='website-home-nearby-types'>
      <TypesTitle>{t('HOME_NEARBY_TYPES_TITLE', 'Store types')}</TypesTitle>
      <TypesList role='group' aria-label={t('HOME_NEARBY_TYPES_TITLE', 'Store types')}>
        {loading
          ? SKELETON_WIDTHS.map((width, index) => <Skeleton inline key={index} width={width} height={chipHeight} borderRadius={chipHeight / 2} />)
          : enabled.map((type) => {
            const label = labelFromApi(t, type.name, `BUSINESS_TYPE_${type.name}`)
            return (
              <Chip
                key={type.id ?? 'all'}
                variant='content'
                edgeImage={<TypeImage type={type} label={label} />}
                selected={type.id === currentTypeSelected}
                onClick={() => choose(type.id)}
              >
                {label}
              </Chip>
            )
          })}
      </TypesList>
    </div>
  )
}

export const NearbyTypes = (props) => {
  const theme = useTheme()
  return (
    <BusinessTypeFilterController
      {...props}
      hideAllCategory={themeHidden(theme, 'business_listing.categories.all')}
      UIComponent={NearbyTypesUI}
      defaultBusinessType={null}
      onChangeBusinessType={props.handleChangeBusinessType}
    />
  )
}
