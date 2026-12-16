-- Sample catalog: 14 published products that can really be added to the
-- cart and bought, plus one draft and one archived product, and DEMO
-- shipping rates so checkout works out of the box.
--
-- Requires migrations 0001-0003 and 0005. Safe to run repeatedly
-- (fixed UUIDs/SKUs + ON CONFLICT):
--   * products and images: re-running restores the sample texts/photos;
--     status is only set on first insert, so a product the seller has
--     unpublished stays unpublished.
--   * variants: re-running updates size/colour/price/weight, but never
--     stock_on_hand, so real inventory isn't reset.
--   * shipping rates: only inserted if the seller hasn't set that row yet.
--
-- Photos: run `npm run seed:images` after this to upload the files for the
-- seed/... image paths below (see supabase/seed-images.json). Until then the
-- storefront draws a line-art placeholder for each product.
--
-- Prices are COP in minor units (centavos): 89.000 COP = 8900000.

-- ---------------------------------------------------------------------------
-- Products
-- ---------------------------------------------------------------------------

insert into products (id, slug, name, description, category, status, material, care_instructions, size_guide, featured, created_at)
values
  -- Brasieres
  ('00000000-0000-0000-0000-000000000004', 'brasier-algodon-calado-marfil', 'Brasier de algodón calado',
   'Brasier sin varilla en algodón calado, con borde de encaje y un lacito en el centro. Copa suave y forrada, ideal para el día a día cuando buscas comodidad sin dejar de sentirte bonita.',
   'Brasieres', 'published',
   'Algodón 95%, elastano 5%. Encaje de nylon en los bordes. Copa forrada en algodón.',
   'Lavar a mano con agua fría y jabón suave. No usar blanqueador. Secar a la sombra, extendido. No planchar el encaje.',
   'brasier', true, now() - interval '2 days'),
  ('00000000-0000-0000-0000-000000000005', 'bralette-tul-negro', 'Bralette de tul negro',
   'Bralette de tul transparente con boleros en el escote y tirantes ajustables. Liviano, sin varilla ni relleno: un básico delicado para lucir bajo blusas abiertas o solo.',
   'Brasieres', 'published',
   'Tul 88% poliamida, 12% elastano. Tirantes elásticos con herrajes metálicos.',
   'Lavar a mano con agua fría. Usar bolsa de malla si lo lavas en lavadora (ciclo delicado). No retorcer. Secar a la sombra.',
   'prenda', false, now() - interval '9 days'),
  ('00000000-0000-0000-0000-000000000006', 'brasier-push-up-nude', 'Brasier push-up nude',
   'Brasier con realce push-up, copa moldeada y varilla suave. Su color nude no se nota bajo la ropa clara y los tirantes se pueden cruzar en la espalda.',
   'Brasieres', 'published',
   'Microfibra 80% poliamida, 20% elastano. Copa con espuma moldeada. Varilla forrada.',
   'Lavar a mano con agua fría. No doblar las copas al guardarlo. No usar secadora.',
   'brasier', false, now() - interval '20 days'),

  -- Panties
  ('00000000-0000-0000-0000-000000000007', 'panty-clasico-lunares', 'Panty clásico de lunares',
   'Panty de tiro medio en algodón suave con estampado de lunares y borde ondulado. Cubre bien, no marca y se siente fresco todo el día.',
   'Panties', 'published',
   'Algodón 92%, elastano 8%. Forro interno 100% algodón.',
   'Lavar en lavadora con ropa de colores similares, agua fría. No usar blanqueador. Secar a la sombra.',
   'panty', false, now() - interval '5 days'),
  ('00000000-0000-0000-0000-000000000008', 'trio-panties-algodon', 'Trío de panties de algodón',
   'Paquete de tres panties tipo bikini en algodón: uno rosa, uno estampado de flores y uno blanco, con borde de encaje y lacito. El básico que nunca sobra en el cajón.',
   'Panties', 'published',
   'Algodón 95%, elastano 5%. Borde de encaje de nylon.',
   'Lavar en lavadora, agua fría, ciclo suave. Secar a la sombra. Se puede planchar a temperatura baja.',
   'panty', true, now() - interval '12 days'),
  ('00000000-0000-0000-0000-000000000009', 'tanga-encaje', 'Tanga de encaje',
   'Tanga en encaje elástico, cómoda y sin costuras que marquen. Viene en tres colores para combinar con tus brasieres favoritos.',
   'Panties', 'published',
   'Encaje 90% poliamida, 10% elastano. Forro interno 100% algodón.',
   'Lavar a mano con agua fría. Secar a la sombra. No planchar.',
   'panty', false, now() - interval '15 days'),

  -- Conjuntos
  ('00000000-0000-0000-0000-000000000001', 'conjunto-encaje-rosa', 'Conjunto de encaje rosa',
   'Conjunto de bralette triangular y tanga en encaje rosa coral, con banda elástica calada. Sin varilla, súper liviano y con una caída muy femenina.',
   'Conjuntos', 'published',
   'Encaje 85% poliamida, 15% elastano. Banda elástica calada. Forro de la tanga en algodón.',
   'Lavar a mano con agua fría y jabón suave. Secar a la sombra, extendido. No usar secadora.',
   'prenda', true, now() - interval '1 day'),
  ('00000000-0000-0000-0000-000000000010', 'conjunto-nube-blanco', 'Conjunto Nube blanco',
   'Brasier con copa preformada y encaje bordado, con su tanga de encaje a juego. Un conjunto blanco, fresco y elegante para ocasiones especiales o para regalar.',
   'Conjuntos', 'published',
   'Microfibra y encaje de poliamida con elastano. Copa preformada con espuma ligera.',
   'Lavar a mano con agua fría. Usar jabón para ropa delicada. No usar blanqueador. Secar a la sombra.',
   'prenda', true, now() - interval '3 days'),
  ('00000000-0000-0000-0000-000000000011', 'conjunto-satin-vino', 'Conjunto de satín vino',
   'Brasier de satín con detalles de encaje y panty a juego. Su brillo suave y el tono vino lo hacen perfecto para una noche especial.',
   'Conjuntos', 'published',
   'Satín 95% poliéster, 5% elastano. Aplicaciones de encaje.',
   'Lavar a mano con agua fría. No retorcer. Planchar al revés a temperatura baja si es necesario.',
   'prenda', false, now() - interval '18 days'),

  -- Bodies
  ('00000000-0000-0000-0000-000000000002', 'body-negro-clasico', 'Body negro clásico',
   'Body de licra con acabado mate, escote redondo y tirantes ajustables. Abotona en la entrepierna y queda perfecto con jeans o faldas.',
   'Bodies', 'published',
   'Licra 85% poliamida, 15% elastano.',
   'Lavar a mano o en lavadora en bolsa de malla, agua fría. No usar secadora.',
   'prenda', false, now() - interval '25 days'),
  ('00000000-0000-0000-0000-000000000012', 'body-encaje-champana', 'Body de encaje champaña',
   'Body en encaje floral con copas suaves y espalda en V. Abraza la figura sin apretar y se puede usar como lencería o debajo de un blazer.',
   'Bodies', 'published',
   'Encaje 90% poliamida, 10% elastano. Forro en copas y entrepierna.',
   'Lavar a mano con agua fría. Secar extendido a la sombra. No planchar el encaje.',
   'prenda', true, now() - interval '6 days'),

  -- Pijamas
  ('00000000-0000-0000-0000-000000000003', 'pijama-satinada-vino', 'Pijama satinada vino',
   'Conjunto de pijama en satín: top de tiras y short con elástico en la cintura.',
   'Pijamas', 'draft',
   'Satín 100% poliéster.',
   'Lavar a mano con agua fría. Planchar al revés a temperatura baja.',
   'prenda', false, now() - interval '30 days'),
  ('00000000-0000-0000-0000-000000000013', 'pijama-algodon-short', 'Pijama de algodón short y camiseta',
   'Pijama fresca de camiseta manga corta y short en algodón peinado. Perfecta para el clima cálido y para dormir como en casa.',
   'Pijamas', 'published',
   'Algodón peinado 100%.',
   'Lavar en lavadora con agua fría. Secar a la sombra. Se puede planchar a temperatura media.',
   'prenda', false, now() - interval '10 days'),
  ('00000000-0000-0000-0000-000000000014', 'pijama-satin-manga-larga', 'Pijama de satín manga larga',
   'Pijama de camisa con botones y pantalón largo en satín suave, con ribete en contraste. Elegante, fresca y muy cómoda para dormir o descansar.',
   'Pijamas', 'published',
   'Satín 97% poliéster, 3% elastano.',
   'Lavar a mano o en ciclo delicado con agua fría. No usar secadora. Planchar al revés a temperatura baja.',
   'prenda', true, now() - interval '4 days'),

  -- Batas
  ('00000000-0000-0000-0000-000000000015', 'bata-kimono-satin', 'Bata kimono de satín',
   'Bata corta tipo kimono en satín, con mangas amplias, cinturón para anudar y bolsillos. Ideal para combinar con tus pijamas o para después del baño.',
   'Batas', 'published',
   'Satín 100% poliéster.',
   'Lavar a mano con agua fría. Colgar en gancho para secar. Planchar a temperatura baja.',
   'prenda', true, now() - interval '7 days'),
  -- Archived: no longer sold, kept so past orders keep their product.
  ('00000000-0000-0000-0000-000000000016', 'bata-termica-polar', 'Bata térmica polar',
   'Bata larga en tela polar con capucha y cinturón. Temporada pasada.',
   'Batas', 'archived',
   'Polar 100% poliéster.',
   'Lavar en lavadora con agua fría. No planchar.',
   'prenda', false, now() - interval '90 days')
on conflict (id) do update set
  slug = excluded.slug,
  name = excluded.name,
  description = excluded.description,
  category = excluded.category,
  material = excluded.material,
  care_instructions = excluded.care_instructions,
  size_guide = excluded.size_guide,
  featured = excluded.featured;

-- ---------------------------------------------------------------------------
-- Variants
-- ---------------------------------------------------------------------------

-- Special stock cases, inserted first so the generic insert below (which
-- never touches stock on conflict) leaves them alone:
--   TEN-RJ-M  exactly 1 unit  -> product page shows "¡Última unidad!" and
--                                checkout lets only one buyer take it.
--   BPN-NG-36C sold out       -> shown as "Agotado", can't be added.
insert into variants (product_id, sku, size, color, price_cop_minor, stock_on_hand, active, weight_grams)
values
  ('00000000-0000-0000-0000-000000000009', 'TEN-RJ-M', 'M', 'Rojo', 3900000, 1, true, 60),
  ('00000000-0000-0000-0000-000000000006', 'BPN-NG-36C', '36C', 'Negro', 9900000, 0, true, 180)
on conflict (sku) do nothing;

-- Every size × colour per product. SKU = prefix-colourcode-size, which
-- matches the SKUs of the original three sample products (CER-RS-S, ...).
with spec (product_id, prefix, sizes, colors, price_cop_minor, stock, weight_grams) as (
  values
    ('00000000-0000-0000-0000-000000000004'::uuid, 'BAC', array['32B','34B','34C','36C'], array['Marfil:MF','Negro:NG'], 8900000, 6, 150),
    ('00000000-0000-0000-0000-000000000005'::uuid, 'BTN', array['S','M','L'], array['Negro:NG','Vino:VN'], 6900000, 8, 90),
    ('00000000-0000-0000-0000-000000000006'::uuid, 'BPN', array['32B','34B','34C','36C'], array['Nude:ND','Negro:NG'], 9900000, 5, 180),
    ('00000000-0000-0000-0000-000000000007'::uuid, 'PCL', array['S','M','L','XL'], array['Blanco con lunares rojos:BL','Negro con lunares blancos:NG'], 3500000, 12, 50),
    ('00000000-0000-0000-0000-000000000008'::uuid, 'TPA', array['S','M','L','XL'], array['Surtido rosa, flores y blanco:SU'], 7900000, 7, 140),
    ('00000000-0000-0000-0000-000000000009'::uuid, 'TEN', array['S','M','L'], array['Negro:NG','Rojo:RJ','Marfil:MF'], 3900000, 9, 60),
    ('00000000-0000-0000-0000-000000000001'::uuid, 'CER', array['S','M','L'], array['Rosa:RS','Negro:NG'], 14900000, 6, 160),
    ('00000000-0000-0000-0000-000000000010'::uuid, 'CNB', array['S','M','L'], array['Blanco:BL'], 13900000, 5, 200),
    ('00000000-0000-0000-0000-000000000011'::uuid, 'CSV', array['S','M','L'], array['Vino:VN','Negro:NG'], 16500000, 4, 210),
    ('00000000-0000-0000-0000-000000000002'::uuid, 'BNC', array['S','M','L'], array['Negro:NG'], 11500000, 7, 220),
    ('00000000-0000-0000-0000-000000000012'::uuid, 'BEC', array['S','M','L'], array['Champaña:CH','Negro:NG'], 18900000, 3, 230),
    ('00000000-0000-0000-0000-000000000003'::uuid, 'PSV', array['S','M','L'], array['Vino:VN'], 15900000, 4, 320),
    ('00000000-0000-0000-0000-000000000013'::uuid, 'PAS', array['S','M','L','XL'], array['Gris jaspe:GR','Rosa palo:RP'], 9900000, 6, 300),
    ('00000000-0000-0000-0000-000000000014'::uuid, 'PSM', array['S','M','L'], array['Champaña:CH','Azul noche:AZ'], 17900000, 4, 420),
    ('00000000-0000-0000-0000-000000000015'::uuid, 'BKS', array['S/M','L/XL'], array['Champaña:CH','Negro:NG','Vino:VN'], 14500000, 4, 380),
    ('00000000-0000-0000-0000-000000000016'::uuid, 'BTP', array['S/M','L/XL'], array['Gris:GR'], 12900000, 0, 700)
)
insert into variants (product_id, sku, size, color, price_cop_minor, stock_on_hand, active, weight_grams)
select s.product_id,
       s.prefix || '-' || split_part(c.color, ':', 2) || '-' || replace(z.size, '/', ''),
       z.size,
       split_part(c.color, ':', 1),
       s.price_cop_minor,
       s.stock,
       true,
       s.weight_grams
  from spec s
 cross join lateral unnest(s.sizes) as z(size)
 cross join lateral unnest(s.colors) as c(color)
on conflict (sku) do update set
  product_id = excluded.product_id,
  size = excluded.size,
  color = excluded.color,
  price_cop_minor = excluded.price_cop_minor,
  weight_grams = excluded.weight_grams;

-- ---------------------------------------------------------------------------
-- Images
-- ---------------------------------------------------------------------------

-- Earlier versions of this seed pointed at placeholder/... files; drop those
-- rows for the sample products only (never touches the seller's own photos).
delete from product_images
 where product_id in (
   '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000002',
   '00000000-0000-0000-0000-000000000003'
 )
   and path like 'placeholder/%';

-- Paths must match supabase/seed-images.json (what `npm run seed:images`
-- uploads). .jpg = stock photo from public/demo/, .png = line-art placeholder.
insert into product_images (id, product_id, path, sort_order, alt_text)
values
  ('00000000-0000-0000-0001-000000000001', '00000000-0000-0000-0000-000000000004', 'seed/brasier-algodon-calado-marfil-1.jpg', 0, 'Brasier de algodón calado color marfil con borde de encaje'),
  ('00000000-0000-0000-0001-000000000002', '00000000-0000-0000-0000-000000000005', 'seed/bralette-tul-negro-1.jpg', 0, 'Bralette de tul negro transparente con boleros'),
  ('00000000-0000-0000-0001-000000000003', '00000000-0000-0000-0000-000000000006', 'seed/brasier-push-up-nude-1.png', 0, 'Ilustración de un brasier'),
  ('00000000-0000-0000-0001-000000000004', '00000000-0000-0000-0000-000000000007', 'seed/panty-clasico-lunares-1.jpg', 0, 'Panty blanco con lunares rojos sobre fondo rosa'),
  ('00000000-0000-0000-0001-000000000005', '00000000-0000-0000-0000-000000000008', 'seed/trio-panties-algodon-1.jpg', 0, 'Tres panties de algodón: rosa, estampado de flores y blanco'),
  ('00000000-0000-0000-0001-000000000006', '00000000-0000-0000-0000-000000000009', 'seed/tanga-encaje-1.png', 0, 'Ilustración de una tanga'),
  ('00000000-0000-0000-0001-000000000007', '00000000-0000-0000-0000-000000000001', 'seed/conjunto-encaje-rosa-1.jpg', 0, 'Conjunto de bralette y tanga de encaje rosa coral'),
  ('00000000-0000-0000-0001-000000000008', '00000000-0000-0000-0000-000000000001', 'seed/conjunto-encaje-rosa-2.png', 1, 'Ilustración de un conjunto de brasier y panty'),
  ('00000000-0000-0000-0001-000000000009', '00000000-0000-0000-0000-000000000010', 'seed/conjunto-nube-blanco-1.jpg', 0, 'Conjunto blanco de brasier y tanga de encaje'),
  ('00000000-0000-0000-0001-000000000010', '00000000-0000-0000-0000-000000000011', 'seed/conjunto-satin-vino-1.png', 0, 'Ilustración de un conjunto de brasier y panty'),
  ('00000000-0000-0000-0001-000000000011', '00000000-0000-0000-0000-000000000002', 'seed/body-negro-clasico-1.png', 0, 'Ilustración de un body'),
  ('00000000-0000-0000-0001-000000000012', '00000000-0000-0000-0000-000000000012', 'seed/body-encaje-champana-1.png', 0, 'Ilustración de un body'),
  ('00000000-0000-0000-0001-000000000013', '00000000-0000-0000-0000-000000000012', 'seed/body-encaje-champana-2.png', 1, 'Ilustración de un body'),
  ('00000000-0000-0000-0001-000000000014', '00000000-0000-0000-0000-000000000003', 'seed/pijama-satinada-vino-1.png', 0, 'Ilustración de una pijama'),
  ('00000000-0000-0000-0001-000000000015', '00000000-0000-0000-0000-000000000013', 'seed/pijama-algodon-short-1.png', 0, 'Ilustración de una pijama de short'),
  ('00000000-0000-0000-0001-000000000016', '00000000-0000-0000-0000-000000000014', 'seed/pijama-satin-manga-larga-1.png', 0, 'Ilustración de una pijama'),
  ('00000000-0000-0000-0001-000000000017', '00000000-0000-0000-0000-000000000015', 'seed/bata-kimono-satin-1.png', 0, 'Ilustración de una bata kimono'),
  ('00000000-0000-0000-0001-000000000018', '00000000-0000-0000-0000-000000000016', 'seed/bata-termica-polar-1.png', 0, 'Ilustración de una bata')
on conflict (id) do update set
  product_id = excluded.product_id,
  path = excluded.path,
  sort_order = excluded.sort_order,
  alt_text = excluded.alt_text;

-- ---------------------------------------------------------------------------
-- Shipping rates
-- ---------------------------------------------------------------------------

-- DEMO RATES, NOT CONFIRMED BY THE SELLER. They exist so checkout works on a
-- fresh project (create_order refuses orders when no rate applies). Before
-- launch the seller must set her real Inter Rapidísimo prices in
-- /admin/envios. Department names must match lib/colombia.ts exactly.
-- ON CONFLICT DO NOTHING: never overwrites a rate she already configured.
insert into shipping_rates (department, rate_cop_minor)
values
  ('*', 1800000),            -- default for every other department: 18.000 COP
  ('Bogotá D.C.', 1200000),  -- 12.000 COP
  ('Antioquia', 1400000)     -- 14.000 COP
on conflict (department) do nothing;
