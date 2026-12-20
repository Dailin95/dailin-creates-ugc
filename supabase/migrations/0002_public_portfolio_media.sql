-- El portfolio público necesita leer la ruta de las portadas. Solo archivos del bucket público `portfolio` que estén en una pieza publicada.
create policy media_assets_public_portfolio on public.media_assets
  for select to anon
  using (
    bucket = 'portfolio'
    and exists (
      select 1 from public.portfolio_items p
      where p.is_published = true
        and (p.cover_asset_id = media_assets.id or p.asset_id = media_assets.id)
    )
  );
