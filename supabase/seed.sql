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
-- seed/v2/... image paths below (see supabase/seed-images.json). Until then the
-- storefront draws a line-art placeholder for each product. The photos are
-- SAMPLE stock pictures (docs/CREDITOS-FOTOS.md), to be replaced by the
-- seller's own photos before launch.
--
-- Prices are COP in minor units (centavos): 89.000 COP = 8900000.

-- ---------------------------------------------------------------------------
-- Products
-- ---------------------------------------------------------------------------

insert into products (id, slug, name, description, category, status, material, care_instructions, size_guide, featured, created_at)
values
  -- Brasieres
  ('00000000-0000-0000-0000-000000000004', 'brasier-triangular-algodon-marfil', 'Brasier triangular de algodón',
   'Brasier triangular sin varilla en algodón suave, con borde fino de encaje y tirantes ajustables. Copa forrada y liviana, ideal para el día a día cuando buscas comodidad sin dejar de sentirte bonita.',
   'Brasieres', 'published',
   'Algodón 95%, elastano 5%. Encaje de nylon en los bordes. Copa forrada en algodón.',
   'Lavar a mano con agua fría y jabón suave. No usar blanqueador. Secar a la sombra, extendido. No planchar el encaje.',
   'brasier', true, now() - interval '2 days'),
  ('00000000-0000-0000-0000-000000000005', 'brasier-balconette-tul-negro', 'Brasier balconette de tul',
   'Brasier balconette en tul transparente, con varilla suave, costuras verticales y tirantes ajustables. Liviano y sin relleno: un básico delicado que realza sin apretar.',
   'Brasieres', 'published',
   'Tul 88% poliamida, 12% elastano. Varilla forrada. Tirantes elásticos con herrajes metálicos.',
   'Lavar a mano con agua fría. Usar bolsa de malla si lo lavas en lavadora (ciclo delicado). No retorcer. Secar a la sombra.',
   'prenda', false, now() - interval '9 days'),
  ('00000000-0000-0000-0000-000000000006', 'brasier-push-up-nude', 'Brasier push-up nude',
   'Brasier con realce push-up, copa moldeada de acabado satinado y varilla suave. Su color nude no se nota bajo la ropa clara y los tirantes se pueden cruzar en la espalda.',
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
   'Paquete de tres panties tipo bikini en algodón: uno rosa, uno blanco de lunares con flores y uno blanco estampado, con borde de encaje y lacito. El básico que nunca sobra en el cajón.',
   'Panties', 'published',
   'Algodón 95%, elastano 5%. Borde de encaje de nylon.',
   'Lavar en lavadora, agua fría, ciclo suave. Secar a la sombra. Se puede planchar a temperatura baja.',
   'panty', true, now() - interval '12 days'),
  ('00000000-0000-0000-0000-000000000009', 'tanga-encaje', 'Tanga de encaje',
   'Tanga en encaje floral elástico, cómoda y con borde festoneado que no marca. Viene en tres colores para combinar con tus brasieres favoritos.',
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
  ('00000000-0000-0000-0000-000000000010', 'conjunto-nube-aguamarina', 'Conjunto Nube aguamarina',
   'Brasier con copa preformada y encaje bordado, con su tanga de encaje a juego. Un conjunto en tono aguamarina, fresco y elegante para ocasiones especiales o para regalar.',
   'Conjuntos', 'published',
   'Microfibra y encaje de poliamida con elastano. Copa preformada con espuma ligera.',
   'Lavar a mano con agua fría. Usar jabón para ropa delicada. No usar blanqueador. Secar a la sombra.',
   'prenda', true, now() - interval '3 days'),
  ('00000000-0000-0000-0000-000000000011', 'conjunto-encaje-negro', 'Conjunto de encaje negro',
   'Brasier de copa suave en tul y encaje con panty de encaje a juego y borde festoneado. Un clásico negro, delicado y transparente, perfecto para una noche especial.',
   'Conjuntos', 'published',
   'Encaje y tul 90% poliamida, 10% elastano. Forro del panty en algodón.',
   'Lavar a mano con agua fría. No retorcer. Secar a la sombra. No planchar el encaje.',
   'prenda', false, now() - interval '18 days'),

  -- Bodies
  ('00000000-0000-0000-0000-000000000002', 'body-negro-clasico', 'Body negro clásico',
   'Body de licra con acabado mate, escote redondo y tirantes ajustables. Abotona en la entrepierna y queda perfecto con jeans o faldas.',
   'Bodies', 'published',
   'Licra 85% poliamida, 15% elastano.',
   'Lavar a mano o en lavadora en bolsa de malla, agua fría. No usar secadora.',
   'prenda', false, now() - interval '25 days'),
  ('00000000-0000-0000-0000-000000000012', 'body-encaje-vino', 'Body de encaje vino',
   'Body de manga corta en encaje floral, con escote bardot y base lisa. Abraza la figura sin apretar y se puede usar como lencería o debajo de un blazer.',
   'Bodies', 'published',
   'Encaje 90% poliamida, 10% elastano. Base en microfibra, forro en la entrepierna.',
   'Lavar a mano con agua fría. Secar extendido a la sombra. No planchar el encaje.',
   'prenda', true, now() - interval '6 days'),

  -- Pijamas
  ('00000000-0000-0000-0000-000000000003', 'pijama-satinada-malva', 'Pijama satinada malva',
   'Conjunto de pijama en satín color malva: top de tiras y short con elástico en la cintura.',
   'Pijamas', 'draft',
   'Satín 100% poliéster.',
   'Lavar a mano con agua fría. Planchar al revés a temperatura baja.',
   'prenda', false, now() - interval '30 days'),
  ('00000000-0000-0000-0000-000000000013', 'pijama-algodon-ribete', 'Pijama de algodón con ribete',
   'Pijama de camisa con botones y pantalón largo en punto de algodón con textura, con ribete en contraste. Suave, fresca y perfecta para dormir como en casa.',
   'Pijamas', 'published',
   'Punto de algodón 95%, elastano 5%.',
   'Lavar en lavadora con agua fría. Secar a la sombra. Se puede planchar a temperatura media.',
   'prenda', false, now() - interval '10 days'),
  ('00000000-0000-0000-0000-000000000014', 'pijama-satin-manga-larga', 'Pijama de satín manga larga',
   'Pijama de camisa amplia y pantalón largo en satín suave, con puños de encaje. Elegante, fresca y muy cómoda para dormir o descansar.',
   'Pijamas', 'published',
   'Satín 97% poliéster, 3% elastano.',
   'Lavar a mano o en ciclo delicado con agua fría. No usar secadora. Planchar al revés a temperatura baja.',
   'prenda', true, now() - interval '4 days'),

  -- Batas
  ('00000000-0000-0000-0000-000000000015', 'bata-kimono-satin', 'Bata kimono de satín',
   'Bata larga tipo kimono en satín, con solapa en contraste, mangas amplias y cinturón para anudar. Ideal para combinar con tus pijamas o para después del baño.',
   'Batas', 'published',
   'Satín 100% poliéster.',
   'Lavar a mano con agua fría. Colgar en gancho para secar. Planchar a temperatura baja.',
   'prenda', true, now() - interval '7 days'),
  -- Archived: no longer sold, kept so past orders keep their product.
  ('00000000-0000-0000-0000-000000000016', 'bata-felpa-blanca', 'Bata de felpa blanca',
   'Bata larga en felpa de algodón con cuello chal y cinturón. Temporada pasada.',
   'Batas', 'archived',
   'Felpa 100% algodón.',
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
    ('00000000-0000-0000-0000-000000000008'::uuid, 'TPA', array['S','M','L','XL'], array['Surtido rosa, lunares y blanco:SU'], 7900000, 7, 140),
    ('00000000-0000-0000-0000-000000000009'::uuid, 'TEN', array['S','M','L'], array['Negro:NG','Rojo:RJ','Marfil:MF'], 3900000, 9, 60),
    ('00000000-0000-0000-0000-000000000001'::uuid, 'CER', array['S','M','L'], array['Rosa:RS','Negro:NG'], 14900000, 6, 160),
    ('00000000-0000-0000-0000-000000000010'::uuid, 'CNB', array['S','M','L'], array['Aguamarina:BL'], 13900000, 5, 200),
    ('00000000-0000-0000-0000-000000000011'::uuid, 'CSV', array['S','M','L'], array['Negro:NG','Vino:VN'], 16500000, 4, 210),
    ('00000000-0000-0000-0000-000000000002'::uuid, 'BNC', array['S','M','L'], array['Negro:NG'], 11500000, 7, 220),
    ('00000000-0000-0000-0000-000000000012'::uuid, 'BEC', array['S','M','L'], array['Vino:CH','Negro:NG'], 18900000, 3, 230),
    ('00000000-0000-0000-0000-000000000003'::uuid, 'PSV', array['S','M','L'], array['Malva:VN'], 15900000, 4, 320),
    ('00000000-0000-0000-0000-000000000013'::uuid, 'PAS', array['S','M','L','XL'], array['Rosa palo:RP','Marfil:GR'], 9900000, 6, 300),
    ('00000000-0000-0000-0000-000000000014'::uuid, 'PSM', array['S','M','L'], array['Champaña:CH','Azul noche:AZ'], 17900000, 4, 420),
    ('00000000-0000-0000-0000-000000000015'::uuid, 'BKS', array['S/M','L/XL'], array['Champaña:CH','Negro:NG','Vino:VN'], 14500000, 4, 380),
    ('00000000-0000-0000-0000-000000000016'::uuid, 'BTP', array['S/M','L/XL'], array['Blanco:GR'], 12900000, 0, 700)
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

-- Seed photos are stock pictures (Unsplash/Pexels, credits in
-- docs/CREDITOS-FOTOS.md) stored in supabase/seed-images/ and uploaded under
-- seed/v2/ by `npm run seed:images`. They are SAMPLES: the seller replaces
-- them with her own photos from the admin panel before launch.
--
-- Re-running replaces the image rows of the sample products: any older seed
-- row (seed/... or placeholder/... path) that is not in the list below is
-- removed. Photos the seller uploaded herself live under <product-id>/... and
-- are never touched, and nothing outside the 16 sample products is touched.
delete from product_images
 where product_id in (
   '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000002',
   '00000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000004',
   '00000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-000000000006',
   '00000000-0000-0000-0000-000000000007', '00000000-0000-0000-0000-000000000008',
   '00000000-0000-0000-0000-000000000009', '00000000-0000-0000-0000-000000000010',
   '00000000-0000-0000-0000-000000000011', '00000000-0000-0000-0000-000000000012',
   '00000000-0000-0000-0000-000000000013', '00000000-0000-0000-0000-000000000014',
   '00000000-0000-0000-0000-000000000015', '00000000-0000-0000-0000-000000000016'
 )
   and (path like 'seed/%' or path like 'placeholder/%')
   and id not between '00000000-0000-0000-0001-000000000001' and '00000000-0000-0000-0001-000000000019';

-- Paths must match supabase/seed-images.json (what `npm run seed:images`
-- uploads). sort_order 0 is the product's main photo.
insert into product_images (id, product_id, path, sort_order, alt_text)
values
  ('00000000-0000-0000-0001-000000000001', '00000000-0000-0000-0000-000000000004', 'seed/v2/brasier-triangular-algodon-marfil-1.jpg', 0, 'Brasier triangular de algodón color marfil colgado en un gancho frente a un biombo de madera tallada'),
  ('00000000-0000-0000-0001-000000000002', '00000000-0000-0000-0000-000000000005', 'seed/v2/brasier-balconette-tul-negro-1.jpg', 0, 'Brasier balconette de tul negro transparente sobre un suéter blanco tejido'),
  ('00000000-0000-0000-0001-000000000003', '00000000-0000-0000-0000-000000000006', 'seed/v2/brasier-push-up-nude-1.jpg', 0, 'Brasier push-up color nude de copa moldeada colgado en un gancho dorado con un collar de perlas'),
  ('00000000-0000-0000-0001-000000000004', '00000000-0000-0000-0000-000000000007', 'seed/v2/panty-clasico-lunares-1.jpg', 0, 'Panty blanco con lunares rojos y borde ondulado sobre fondo rosa'),
  ('00000000-0000-0000-0001-000000000005', '00000000-0000-0000-0000-000000000008', 'seed/v2/trio-panties-algodon-1.jpg', 0, 'Tres panties de algodón tipo bikini: rosa, blanco de lunares con flores y blanco estampado'),
  ('00000000-0000-0000-0001-000000000006', '00000000-0000-0000-0000-000000000009', 'seed/v2/tanga-encaje-1.jpg', 0, 'Tanga de encaje floral rojo colgada de una rama frente a una cortina iluminada'),
  ('00000000-0000-0000-0001-000000000007', '00000000-0000-0000-0000-000000000001', 'seed/v2/conjunto-encaje-rosa-1.jpg', 0, 'Conjunto de bralette triangular y tanga de encaje rosa coral en un maniquí de alambre'),
  ('00000000-0000-0000-0001-000000000009', '00000000-0000-0000-0000-000000000010', 'seed/v2/conjunto-nube-aguamarina-1.jpg', 0, 'Conjunto aguamarina de brasier con copa preformada y tanga de encaje en un maniquí de alambre con flores secas'),
  ('00000000-0000-0000-0001-000000000010', '00000000-0000-0000-0000-000000000011', 'seed/v2/conjunto-encaje-negro-1.jpg', 0, 'Conjunto de brasier de tul y panty de encaje negro sobre una sábana de satín rosa claro'),
  ('00000000-0000-0000-0001-000000000011', '00000000-0000-0000-0000-000000000002', 'seed/v2/body-negro-clasico-1.jpg', 0, 'Modelo con body negro de tirantes delgados y escote redondo sobre fondo claro'),
  ('00000000-0000-0000-0001-000000000012', '00000000-0000-0000-0000-000000000012', 'seed/v2/body-encaje-vino-1.jpg', 0, 'Body de encaje floral color vino de manga corta colgado con pinzas sobre tela blanca'),
  ('00000000-0000-0000-0001-000000000014', '00000000-0000-0000-0000-000000000003', 'seed/v2/pijama-satinada-malva-1.jpg', 0, 'Modelo con pijama de satín malva: top de tiras y short'),
  ('00000000-0000-0000-0001-000000000015', '00000000-0000-0000-0000-000000000013', 'seed/v2/pijama-algodon-ribete-1.jpg', 0, 'Pijama de algodón rosa palo con ribete blanco, camisa y pantalón colgados en ganchos'),
  ('00000000-0000-0000-0001-000000000016', '00000000-0000-0000-0000-000000000014', 'seed/v2/pijama-satin-manga-larga-1.jpg', 0, 'Modelo sentada en un sofá con pijama de satín champaña de manga larga y pantalón'),
  ('00000000-0000-0000-0001-000000000017', '00000000-0000-0000-0000-000000000015', 'seed/v2/bata-kimono-satin-1.jpg', 0, 'Modelo con bata larga de satín champaña con solapa marfil y cinturón anudado'),
  ('00000000-0000-0000-0001-000000000018', '00000000-0000-0000-0000-000000000016', 'seed/v2/bata-felpa-blanca-1.jpg', 0, 'Detalle de una bata de felpa blanca con cuello chal'),
  ('00000000-0000-0000-0001-000000000008', '00000000-0000-0000-0000-000000000013', 'seed/v2/pijama-algodon-ribete-2.jpg', 1, 'Pijama de algodón marfil con ribete negro, camisa y pantalón colgados en ganchos'),
  ('00000000-0000-0000-0001-000000000013', '00000000-0000-0000-0000-000000000014', 'seed/v2/pijama-satin-manga-larga-2.jpg', 1, 'Detalle del satín champaña y el puño de la pijama de manga larga'),
  ('00000000-0000-0000-0001-000000000019', '00000000-0000-0000-0000-000000000015', 'seed/v2/bata-kimono-satin-2.jpg', 1, 'Modelo con bata de satín negra anudada en la cintura')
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
