import React from 'react'
import { useTheme } from 'styled-components'
import { brandTiles } from '~/utils/franchiseBrand'
import { useLanguage } from '~components/contexts/LanguageContext'
import { Section, useBrandLink } from './Frame'
import { Gift, GiftImage, GiftText, Gifts } from './styles'

/**
 * `gallery`, "Gifts and more": the brand's own tiles (`site.brand.tile_*`: a gift card, merch, whatever it sells or
 * announces), each with its title, its line, its picture and its link. A tile with no link (or one that cannot be
 * followed) is the same tile, not a link. None written: no section.
 */
export const EditorialGifts = () => {
  const [, t] = useLanguage()
  const link = useBrandLink()
  const tiles = brandTiles(useTheme())
  if (!tiles.length) return null

  return (
    <Section name='gallery' title={t('LANDING_EDITORIAL_TILES_TITLE', 'Gifts and more')}>
      <Gifts>
        {tiles.map((tile, index) => {
          const anchor = link(tile.url)
          return (
            <Gift key={`${index}-${tile.title}`} as={anchor ? 'a' : 'div'} {...anchor} $at={index}>
              {tile.image && <GiftImage src={tile.image} alt='' loading='lazy' decoding='async' />}
              <GiftText $photo={!!tile.image}>
                <h3>{tile.title}</h3>
                {tile.text && <p>{tile.text}</p>}
              </GiftText>
            </Gift>
          )
        })}
      </Gifts>
    </Section>
  )
}
