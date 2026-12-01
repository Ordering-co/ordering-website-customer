// A custom page as `GET site_content/pages/{slug}` answers it (the contract of implementation notes): the public page, with its
// sections ordered and visible, each with the map `text` of its language. One section is hidden and out of order on purpose.
export const page = {
  id: 7,
  site_id: 3,
  slug: 'our-kitchen',
  name: 'Our kitchen',
  enabled: true,
  public: true,
  seo_title: 'Kitchen | Luna',
  seo_description: 'Meet our kitchen',
  seo_image: 'https://assets.example/share.jpg',
  sections: [
    { id: 'order', type: 'order_cta', order: 1, visible: true, settings: {}, text: { label: 'Order now' } },
    { id: 'draft', type: 'rich_text', order: 0, visible: false, settings: {}, text: { title: 'Draft', body: 'Hidden' } },
    { id: 'intro', type: 'rich_text', order: 0, visible: true, settings: { image: 'https://assets.example/kitchen.jpg' }, text: { title: 'Our kitchen intro', body: 'Fresh every day.\nFrom scratch.' } }
  ]
}
