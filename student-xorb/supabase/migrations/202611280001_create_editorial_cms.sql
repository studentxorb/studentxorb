-- Additive Student X'Orb editorial CMS proposal. Review and stage-test before use.
-- Does not alter college application tables. One-shot migration; reconcile live
-- migration history first. All article writes occur through authenticated RPCs.
begin;
set local lock_timeout = '5s';

create table public.editorial_role_assignments (
  user_id uuid not null references auth.users(id) on delete cascade,
  role_name text not null check (role_name in ('SUPER_ADMIN','ADMINISTRATOR','EDITOR_IN_CHIEF','EDITOR','REVIEWER','AUTHOR')),
  assigned_by uuid references auth.users(id) on delete set null,
  assigned_at timestamptz not null default now(), primary key (user_id,role_name)
);
create index editorial_role_assignments_role_user_idx on public.editorial_role_assignments(role_name,user_id);
create function public.has_editorial_role(required_roles text[]) returns boolean
language sql stable security definer set search_path=pg_catalog as $$
select exists(select 1 from public.editorial_role_assignments r where r.user_id=auth.uid() and r.role_name=any(required_roles));
$$;
revoke all on function public.has_editorial_role(text[]) from public,anon;
grant execute on function public.has_editorial_role(text[]) to anon,authenticated;

create table public.editorial_categories (
  id uuid primary key default gen_random_uuid(), name text not null check(length(trim(name))>0),
  slug text not null check(slug~'^[a-z0-9]+(-[a-z0-9]+)*$'), description text,
  display_order integer not null default 0, is_active boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create unique index editorial_categories_slug_lower_uidx on public.editorial_categories(lower(slug));
create table public.editorial_authors (
  id uuid primary key default gen_random_uuid(), display_name text not null check(length(trim(display_name))>0),
  biography text, profile_image_url text, is_public boolean not null default false,
  account_user_id uuid unique references auth.users(id) on delete set null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);

create table public.editorial_articles (
  id uuid primary key default gen_random_uuid(), legacy_route_id text unique,
  -- NULL only for known legacy rows; new article RPC requires a valid slug.
  slug text, title text not null check(length(trim(title))>0), subtitle text, excerpt text,
  body text not null default '', category_id uuid references public.editorial_categories(id) on delete set null,
  category_label text not null default '', author_profile_id uuid references public.editorial_authors(id) on delete set null,
  byline text not null default '', author_bio text, owner_user_id uuid references auth.users(id) on delete set null,
  created_by uuid references auth.users(id) on delete set null, read_time text not null default '',
  featured_image text, image_caption text, image_alt text, seo_title text, seo_description text, og_image text,
  status text not null default 'draft' check(status in ('draft','in_review','approved','scheduled','published','archived')),
  scheduled_at timestamptz, publication_date timestamptz, published_at timestamptz,
  version bigint not null default 1 check(version>0), content_version bigint not null default 1 check(content_version>0),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  constraint editorial_articles_slug_format check(slug is null or slug~'^[a-z0-9]+(-[a-z0-9]+)*$'),
  constraint editorial_articles_scheduled_time check(status<>'scheduled' or scheduled_at is not null)
);
create unique index editorial_articles_slug_lower_uidx on public.editorial_articles(lower(slug)) where slug is not null;
create index editorial_articles_publication_idx on public.editorial_articles(published_at desc,id) where status='published';
create index editorial_articles_status_updated_idx on public.editorial_articles(status,updated_at desc);
create index editorial_articles_owner_status_idx on public.editorial_articles(owner_user_id,status,updated_at desc);
create index editorial_articles_category_status_idx on public.editorial_articles(category_id,status,published_at desc);
create index editorial_articles_schedule_idx on public.editorial_articles(scheduled_at,id) where status='scheduled';
create index editorial_articles_created_by_idx on public.editorial_articles(created_by);
create index editorial_articles_author_profile_idx on public.editorial_articles(author_profile_id);

create table public.editorial_tags (
  id uuid primary key default gen_random_uuid(), name text not null check(length(trim(name))>0),
  slug text not null check(slug~'^[a-z0-9]+(-[a-z0-9]+)*$'), created_at timestamptz not null default now()
);
create unique index editorial_tags_slug_lower_uidx on public.editorial_tags(lower(slug));
create table public.editorial_article_tags (
  article_id uuid not null references public.editorial_articles(id) on delete restrict,
  tag_id uuid not null references public.editorial_tags(id) on delete restrict,
  created_at timestamptz not null default now(), primary key(article_id,tag_id)
);
create index editorial_article_tags_tag_article_idx on public.editorial_article_tags(tag_id,article_id);

create table public.editorial_article_revisions (
  id uuid primary key default gen_random_uuid(), article_id uuid not null references public.editorial_articles(id) on delete restrict,
  version bigint not null check(version>0), actor_user_id uuid references auth.users(id) on delete set null,
  snapshot jsonb not null check(jsonb_typeof(snapshot)='object'), change_summary text,
  created_at timestamptz not null default now(), unique(article_id,version)
);
create index editorial_article_revisions_timeline_idx on public.editorial_article_revisions(article_id,created_at desc);
create index editorial_article_revisions_actor_idx on public.editorial_article_revisions(actor_user_id,created_at desc);
create table public.editorial_article_reviews (
  id uuid primary key default gen_random_uuid(), event_order bigint generated always as identity unique,
  article_id uuid not null references public.editorial_articles(id) on delete restrict,
  actor_user_id uuid references auth.users(id) on delete set null,
  decision text not null check(decision in ('submitted','approved','rejected')),
  comment text not null default '', content_version bigint not null check(content_version>0),
  created_at timestamptz not null default now(),
  constraint editorial_review_rejection_comment check(decision<>'rejected' or length(trim(comment))>0)
);
create index editorial_article_reviews_timeline_idx on public.editorial_article_reviews(article_id,event_order desc);
create index editorial_article_reviews_actor_idx on public.editorial_article_reviews(actor_user_id,created_at desc);
create table public.editorial_media_assets (
  id uuid primary key default gen_random_uuid(), storage_bucket text not null, object_path text not null,
  original_filename text not null, mime_type text not null check(length(trim(mime_type))>0),
  byte_size bigint not null check(byte_size>0), checksum_sha256 text, alt_text text,
  uploaded_by uuid references auth.users(id) on delete set null, created_at timestamptz not null default now(),
  unique(storage_bucket,object_path)
);
create index editorial_media_assets_uploader_idx on public.editorial_media_assets(uploaded_by,created_at desc);
create table public.editorial_activity_logs (
  id uuid primary key default gen_random_uuid(), actor_user_id uuid references auth.users(id) on delete set null,
  action text not null, entity_type text not null, entity_id uuid,
  article_version bigint check(article_version is null or article_version>0), request_id text,
  metadata jsonb not null default '{}'::jsonb check(jsonb_typeof(metadata)='object'), created_at timestamptz not null default now()
);
create index editorial_activity_timeline_idx on public.editorial_activity_logs(created_at desc);
create index editorial_activity_entity_idx on public.editorial_activity_logs(entity_type,entity_id,created_at desc);
create index editorial_activity_actor_idx on public.editorial_activity_logs(actor_user_id,created_at desc);
create table public.editorial_revalidation_outbox (
  id uuid primary key default gen_random_uuid(), article_id uuid not null references public.editorial_articles(id) on delete restrict,
  paths text[] not null check(cardinality(paths)>0), created_at timestamptz not null default now(),
  attempts integer not null default 0 check(attempts>=0), max_attempts integer not null default 8 check(max_attempts>0),
  next_attempt_at timestamptz not null default now(), locked_until timestamptz, lease_token uuid,
  processed_at timestamptz, dead_lettered_at timestamptz, last_error text,
  constraint editorial_revalidation_terminal_state check(processed_at is null or dead_lettered_at is null)
);
create index editorial_revalidation_pending_idx on public.editorial_revalidation_outbox(next_attempt_at,created_at) where processed_at is null;

-- These views expose only public article/profile fields; public article rows must be explicitly published.
create view public.editorial_public_articles with(security_barrier=true) as
select legacy_route_id,slug,title,subtitle,excerpt,body,category_label,byline,author_bio,read_time,
  featured_image,image_caption,image_alt,seo_title,seo_description,og_image,publication_date,'published'::text as status
from public.editorial_articles where status='published';
create view public.editorial_public_authors with(security_barrier=true) as
select display_name,biography,profile_image_url from public.editorial_authors where is_public;
create view public.editorial_public_article_tags with(security_barrier=true) as
select a.legacy_route_id,a.slug as article_slug,t.slug as tag_slug,t.name as tag_name
from public.editorial_article_tags link
join public.editorial_articles a on a.id=link.article_id
join public.editorial_tags t on t.id=link.tag_id
where a.status='published';
-- These are owner-context views (PostgreSQL default security_invoker=false). Their
-- owner must be a trusted migration owner with access to the base tables. Only
-- the explicit projected columns are exposed; keep anon/authenticated base-table
-- SELECT revoked and grant SELECT on these views only. security_barrier prevents
-- unsafe predicate pushdown; it is not itself an authorization boundary.
comment on view public.editorial_public_articles is 'Owner-context public projection; only published article fields, no internal UUID/owner/creator/version.';
comment on view public.editorial_public_authors is 'Owner-context public projection; public profile fields only, no profile/account identifiers.';
comment on view public.editorial_public_article_tags is 'Owner-context public projection; published article route and public tag fields only.';

-- Called only inside a mutation RPC. Failure to write any required history or
-- revalidation row aborts the parent transaction.
create function public.editorial_record_change(p_article public.editorial_articles,p_actor uuid,p_summary text,p_action text,p_revalidate boolean default false)
returns void language plpgsql security definer set search_path=pg_catalog as $$
begin
  insert into public.editorial_article_revisions(article_id,version,actor_user_id,snapshot,change_summary)
  values((p_article).id,(p_article).version,p_actor,
    jsonb_build_object('legacy_route_id',(p_article).legacy_route_id,'slug',(p_article).slug,'title',(p_article).title,
    'subtitle',(p_article).subtitle,'excerpt',(p_article).excerpt,'body',(p_article).body,'category_id',(p_article).category_id,
    'category_label',(p_article).category_label,'author_profile_id',(p_article).author_profile_id,'byline',(p_article).byline,
    'author_bio',(p_article).author_bio,'read_time',(p_article).read_time,'featured_image',(p_article).featured_image,
    'image_caption',(p_article).image_caption,'image_alt',(p_article).image_alt,'seo_title',(p_article).seo_title,
    'seo_description',(p_article).seo_description,'og_image',(p_article).og_image,'status',(p_article).status,
    'scheduled_at',(p_article).scheduled_at,'publication_date',(p_article).publication_date,'published_at',(p_article).published_at,
    'version',(p_article).version,'content_version',(p_article).content_version),p_summary);
  insert into public.editorial_activity_logs(actor_user_id,action,entity_type,entity_id,article_version,metadata)
  values(p_actor,p_action,'article',(p_article).id,(p_article).version,
    jsonb_build_object('legacy_route_id',(p_article).legacy_route_id,'status',(p_article).status));
  if p_revalidate then
    insert into public.editorial_revalidation_outbox(article_id,paths)
    values((p_article).id,array_remove(array['/',
      case when (p_article).legacy_route_id is not null then '/articles/'||(p_article).legacy_route_id end,
      case when (p_article).slug is not null then '/articles/'||(p_article).slug end],null));
  end if;
end; $$;

create function public.editorial_create_article(p_payload jsonb) returns uuid
language plpgsql security definer set search_path=pg_catalog as $$
declare
  v_actor uuid:=auth.uid(); v_row public.editorial_articles; v_slug text; v_title text;
  v_editor boolean; v_profile public.editorial_authors; v_profile_id uuid; v_byline text; v_bio text;
begin
  if v_actor is null or not public.has_editorial_role(array['SUPER_ADMIN','ADMINISTRATOR','EDITOR_IN_CHIEF','EDITOR','AUTHOR'])
    then raise exception 'not authorized' using errcode='42501'; end if;
  if jsonb_typeof(p_payload) is distinct from 'object' then raise exception 'payload must be an object' using errcode='22023'; end if;
  if p_payload ? 'status' and p_payload->>'status'<>'draft' then raise exception 'new articles must start as draft' using errcode='22023'; end if;
  v_title:=nullif(trim(p_payload->>'title'),''); v_slug:=nullif(trim(p_payload->>'slug'),'');
  if v_title is null or v_slug is null or v_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' then
    raise exception 'title and valid slug are required' using errcode='22023'; end if;
  v_editor:=public.has_editorial_role(array['SUPER_ADMIN','ADMINISTRATOR','EDITOR_IN_CHIEF','EDITOR']);
  if public.has_editorial_role(array['AUTHOR']) and not v_editor then
    select * into v_profile from public.editorial_authors where account_user_id=v_actor;
    if not found then raise exception 'an account-linked author profile is required' using errcode='42501'; end if;
    v_profile_id:=v_profile.id; v_byline:=v_profile.display_name; v_bio:=v_profile.biography;
  else
    v_profile_id:=nullif(p_payload->>'authorProfileId','')::uuid;
    v_byline:=coalesce(p_payload->>'author',''); v_bio:=p_payload->>'authorBio';
  end if;
  insert into public.editorial_articles(slug,title,subtitle,excerpt,body,category_id,category_label,
    author_profile_id,byline,author_bio,owner_user_id,created_by,read_time,featured_image,image_caption,
    image_alt,seo_title,seo_description,og_image,status)
  values(v_slug,v_title,p_payload->>'subtitle',p_payload->>'excerpt',coalesce(p_payload->>'content',''),
    nullif(p_payload->>'categoryId','')::uuid,coalesce(p_payload->>'category',''),
    v_profile_id,v_byline,v_bio,
    v_actor,v_actor,coalesce(p_payload->>'readTime',''),p_payload->>'imageUrl',p_payload->>'imageCaption',
    p_payload->>'imageAlt',p_payload->>'seoTitle',p_payload->>'seoDescription',p_payload->>'ogImage','draft')
  returning * into v_row;
  perform public.editorial_record_change(v_row,v_actor,'Initial draft','article_created'); return v_row.id;
end; $$;

create function public.editorial_update_article(p_article_id uuid,p_expected_version bigint,p_payload jsonb)
returns bigint language plpgsql security definer set search_path=pg_catalog as $$
declare v_actor uuid:=auth.uid(); v_old public.editorial_articles; v_new public.editorial_articles; v_editor boolean;
begin
  if v_actor is null or jsonb_typeof(p_payload) is distinct from 'object' then raise exception 'invalid request' using errcode='22023'; end if;
  if p_payload ?| array['status','owner_user_id','created_by','version','content_version','scheduled_at','published_at'] then
    raise exception 'workflow and ownership fields cannot be edited as content' using errcode='22023'; end if;
  select * into v_old from public.editorial_articles where id=p_article_id for update;
  if not found then raise exception 'article not found' using errcode='P0002'; end if;
  if v_old.version<>p_expected_version then raise exception 'article version conflict' using errcode='40001'; end if;
  v_editor:=public.has_editorial_role(array['SUPER_ADMIN','ADMINISTRATOR','EDITOR_IN_CHIEF','EDITOR']);
  if not ((v_editor and v_old.status='draft') or (v_old.owner_user_id=v_actor and v_old.status='draft'
    and public.has_editorial_role(array['AUTHOR']))) then raise exception 'not permitted to edit' using errcode='42501'; end if;
  if not v_editor and p_payload ?| array['authorProfileId','author','authorBio'] then
    raise exception 'authors cannot change editorial byline/profile fields' using errcode='42501'; end if;
  if p_payload ? 'title' and nullif(trim(p_payload->>'title'),'') is null then raise exception 'title is required' using errcode='22023'; end if;
  if p_payload ? 'slug' and nullif(trim(p_payload->>'slug'),'') is null and v_old.legacy_route_id is null then raise exception 'slug required' using errcode='22023'; end if;
  if p_payload ? 'slug' and nullif(trim(p_payload->>'slug'),'') is not null and trim(p_payload->>'slug') !~ '^[a-z0-9]+(-[a-z0-9]+)*$' then raise exception 'invalid slug' using errcode='22023'; end if;
  update public.editorial_articles set
    slug=case when p_payload ? 'slug' then nullif(trim(p_payload->>'slug'),'') else slug end,
    title=case when p_payload ? 'title' then trim(p_payload->>'title') else title end,
    subtitle=case when p_payload ? 'subtitle' then p_payload->>'subtitle' else subtitle end,
    excerpt=case when p_payload ? 'excerpt' then p_payload->>'excerpt' else excerpt end,
    body=case when p_payload ? 'content' then coalesce(p_payload->>'content','') else body end,
    category_id=case when p_payload ? 'categoryId' then nullif(p_payload->>'categoryId','')::uuid else category_id end,
    category_label=case when p_payload ? 'category' then coalesce(p_payload->>'category','') else category_label end,
    author_profile_id=case when p_payload ? 'authorProfileId' then nullif(p_payload->>'authorProfileId','')::uuid else author_profile_id end,
    byline=case when p_payload ? 'author' then coalesce(p_payload->>'author','') else byline end,
    author_bio=case when p_payload ? 'authorBio' then p_payload->>'authorBio' else author_bio end,
    read_time=case when p_payload ? 'readTime' then coalesce(p_payload->>'readTime','') else read_time end,
    featured_image=case when p_payload ? 'imageUrl' then p_payload->>'imageUrl' else featured_image end,
    image_caption=case when p_payload ? 'imageCaption' then p_payload->>'imageCaption' else image_caption end,
    image_alt=case when p_payload ? 'imageAlt' then p_payload->>'imageAlt' else image_alt end,
    seo_title=case when p_payload ? 'seoTitle' then p_payload->>'seoTitle' else seo_title end,
    seo_description=case when p_payload ? 'seoDescription' then p_payload->>'seoDescription' else seo_description end,
    og_image=case when p_payload ? 'ogImage' then p_payload->>'ogImage' else og_image end,
    version=version+1,content_version=content_version+1,updated_at=now()
  where id=p_article_id returning * into v_new;
  perform public.editorial_record_change(v_new,v_actor,'Content updated','article_updated'); return v_new.version;
end; $$;

create function public.editorial_transition_article(p_article_id uuid,p_expected_version bigint,p_action text,
  p_comment text default '',p_scheduled_at timestamptz default null)
returns bigint language plpgsql security definer set search_path=pg_catalog as $$
declare v_actor uuid:=auth.uid(); v_old public.editorial_articles; v_new public.editorial_articles;
  v_review public.editorial_article_reviews; v_publisher boolean; v_reviewer boolean; v_status text;
  v_decision text; v_revalidate boolean:=false;
begin
  if v_actor is null then raise exception 'not authorized' using errcode='42501'; end if;
  select * into v_old from public.editorial_articles where id=p_article_id for update;
  if not found then raise exception 'article not found' using errcode='P0002'; end if;
  if v_old.version<>p_expected_version then raise exception 'article version conflict' using errcode='40001'; end if;
  v_publisher:=public.has_editorial_role(array['SUPER_ADMIN','ADMINISTRATOR','EDITOR_IN_CHIEF']);
  v_reviewer:=public.has_editorial_role(array['SUPER_ADMIN','ADMINISTRATOR','EDITOR_IN_CHIEF','EDITOR','REVIEWER']);
  v_status:=v_old.status;
  if p_action='submit_review' then
    if v_old.status<>'draft' or not ((v_old.owner_user_id=v_actor and public.has_editorial_role(array['AUTHOR']))
      or public.has_editorial_role(array['SUPER_ADMIN','ADMINISTRATOR','EDITOR_IN_CHIEF','EDITOR'])) then raise exception 'cannot submit article' using errcode='42501'; end if;
    if length(trim(v_old.title))=0 or length(trim(v_old.category_label))=0
      or length(trim(v_old.byline))=0 or length(trim(v_old.body))=0 then
      raise exception 'article is incomplete for review' using errcode='22023'; end if;
    v_status:='in_review';v_decision:='submitted';
  elsif p_action in ('approve','reject') then
    if not v_reviewer or v_old.status<>'in_review' then raise exception 'not permitted to review' using errcode='42501'; end if;
    if v_old.owner_user_id=v_actor then raise exception 'self-review is prohibited' using errcode='42501'; end if;
    select * into v_review from public.editorial_article_reviews where article_id=p_article_id order by event_order desc limit 1;
    if not found or v_review.decision<>'submitted' or v_review.content_version<>v_old.content_version then raise exception 'current content was not submitted' using errcode='42501'; end if;
    if p_action='reject' and length(trim(coalesce(p_comment,'')))=0 then raise exception 'rejection comment required' using errcode='22023'; end if;
    v_status:=case when p_action='approve' then 'approved' else 'draft' end;
    v_decision:=case when p_action='approve' then 'approved' else 'rejected' end;
  elsif p_action in ('publish','schedule','unpublish','unschedule','archive','restore','return_to_draft') then
    if not v_publisher then raise exception 'not permitted to manage publication' using errcode='42501'; end if;
    if p_action in ('publish','schedule') then
      select * into v_review from public.editorial_article_reviews where article_id=p_article_id order by event_order desc limit 1;
      if not found or v_review.decision<>'approved' or v_review.content_version<>v_old.content_version then raise exception 'content has no current approval' using errcode='42501'; end if;
    end if;
    if p_action='publish' and v_old.status in ('approved','scheduled') then v_status:='published';v_revalidate:=true;
    elsif p_action='schedule' and v_old.status='approved' and p_scheduled_at is not null and p_scheduled_at>now() then v_status:='scheduled';
    elsif p_action='unpublish' and v_old.status='published' then v_status:='approved';v_revalidate:=true;
    elsif p_action='unschedule' and v_old.status='scheduled' then v_status:='approved';
    elsif p_action='archive' and v_old.status in ('published','approved','scheduled') then v_status:='archived';v_revalidate:=(v_old.status='published');
    elsif p_action='restore' and v_old.status='archived' then v_status:='draft';
    elsif p_action='return_to_draft' and v_old.status in ('published','approved','scheduled') then v_status:='draft';v_revalidate:=(v_old.status='published');
    else raise exception 'invalid status transition' using errcode='22023'; end if;
  else raise exception 'unsupported workflow action' using errcode='22023'; end if;
  update public.editorial_articles set status=v_status,
    scheduled_at=case when p_action='schedule' then p_scheduled_at when p_action in ('publish','unpublish','unschedule','archive','restore','return_to_draft') then null else scheduled_at end,
    published_at=case when v_status='published' then now() when v_old.status='published' and v_status<>'published' then null else published_at end,
    version=version+1,updated_at=now() where id=p_article_id returning * into v_new;
  if v_decision is not null then insert into public.editorial_article_reviews(article_id,actor_user_id,decision,comment,content_version)
    values(p_article_id,v_actor,v_decision,coalesce(p_comment,''),v_old.content_version); end if;
  perform public.editorial_record_change(v_new,v_actor,'Workflow: '||p_action,'article_'||p_action,v_revalidate);
  return v_new.version;
end; $$;

-- Idempotent for identical source rows; conflict on changed data. Only Super Admin
-- can import the three known rows. No author/profile/date/slug is fabricated.
create function public.editorial_import_legacy_article(p_legacy_route_id text,p_payload jsonb)
returns uuid language plpgsql security definer set search_path=pg_catalog as $$
declare v_actor uuid:=auth.uid();v_old public.editorial_articles;v_new public.editorial_articles;v_title text;
begin
  if v_actor is null or not public.has_editorial_role(array['SUPER_ADMIN']) then raise exception 'super admin required' using errcode='42501'; end if;
  if p_legacy_route_id is null or p_legacy_route_id not in ('1','2','3')
    or jsonb_typeof(p_payload) is distinct from 'object' or p_payload->>'status' is distinct from 'published' then
    raise exception 'invalid legacy row' using errcode='22023'; end if;
  if not (p_payload ?& array['id','title','category','author','authorBio','readTime','imageUrl','excerpt','content','status'])
    or (p_payload - array['id','title','category','author','authorBio','readTime','imageUrl','excerpt','content','status','slug','publicationDate']) <> '{}'::jsonb
    or p_payload->>'id' is distinct from p_legacy_route_id
    or jsonb_typeof(p_payload->'id')<>'string' or jsonb_typeof(p_payload->'title')<>'string'
    or jsonb_typeof(p_payload->'category')<>'string' or jsonb_typeof(p_payload->'author')<>'string'
    or jsonb_typeof(p_payload->'authorBio')<>'string' or jsonb_typeof(p_payload->'readTime')<>'string'
    or jsonb_typeof(p_payload->'imageUrl')<>'string' or jsonb_typeof(p_payload->'excerpt')<>'string'
    or jsonb_typeof(p_payload->'content')<>'string' or jsonb_typeof(p_payload->'status')<>'string'
    or (p_payload ? 'slug' and jsonb_typeof(p_payload->'slug') not in ('string','null'))
    or (p_payload ? 'publicationDate' and jsonb_typeof(p_payload->'publicationDate') not in ('string','null'))
    or (jsonb_typeof(p_payload->'publicationDate')='string' and length(trim(p_payload->>'publicationDate'))=0) then
    raise exception 'legacy payload fields or types are invalid' using errcode='22023'; end if;
  if length(trim(p_payload->>'title'))=0 or trim(p_payload->>'title')<>p_payload->>'title'
    or length(trim(p_payload->>'category'))=0
    or length(trim(p_payload->>'author'))=0 or length(trim(p_payload->>'readTime'))=0
    or length(trim(p_payload->>'imageUrl'))=0 or length(trim(p_payload->>'content'))=0 then
    raise exception 'required legacy text is empty' using errcode='22023'; end if;
  if nullif(trim(p_payload->>'slug'),'') is not null then raise exception 'legacy slug must remain null' using errcode='22023'; end if;
  v_title:=nullif(trim(p_payload->>'title'),'');if v_title is null then raise exception 'title required' using errcode='22023'; end if;
  select * into v_old from public.editorial_articles where legacy_route_id=p_legacy_route_id for update;
  if found then
    if v_old.status='published' and v_old.slug is null and v_old.title is not distinct from v_title
      and v_old.category_label is not distinct from coalesce(p_payload->>'category','')
      and v_old.byline is not distinct from coalesce(p_payload->>'author','')
      and v_old.author_bio is not distinct from p_payload->>'authorBio'
      and v_old.read_time is not distinct from coalesce(p_payload->>'readTime','')
      and v_old.featured_image is not distinct from p_payload->>'imageUrl'
      and v_old.excerpt is not distinct from p_payload->>'excerpt'
      and v_old.body is not distinct from coalesce(p_payload->>'content','')
      and v_old.publication_date is not distinct from nullif(p_payload->>'publicationDate','')::timestamptz then return v_old.id; end if;
    raise exception 'legacy route exists with different data' using errcode='23505';
  end if;
  insert into public.editorial_articles(legacy_route_id,slug,title,excerpt,body,category_label,byline,author_bio,
    read_time,featured_image,status,publication_date,published_at,owner_user_id,created_by,version,content_version)
  values(p_legacy_route_id,null,v_title,p_payload->>'excerpt',coalesce(p_payload->>'content',''),
    coalesce(p_payload->>'category',''),coalesce(p_payload->>'author',''),p_payload->>'authorBio',
    coalesce(p_payload->>'readTime',''),p_payload->>'imageUrl','published',
    nullif(p_payload->>'publicationDate','')::timestamptz,null,null,v_actor,1,1) returning * into v_new;
  perform public.editorial_record_change(v_new,v_actor,'Legacy import','legacy_article_imported',true);return v_new.id;
end; $$;

create function public.editorial_assign_role(p_user_id uuid,p_role_name text,p_assign boolean default true)
returns void language plpgsql security definer set search_path=pg_catalog as $$
declare v_actor uuid:=auth.uid();v_super_admin_count bigint;
begin
  if v_actor is null or p_user_id is null or p_role_name is null or p_role_name not in ('SUPER_ADMIN','ADMINISTRATOR','EDITOR_IN_CHIEF','EDITOR','REVIEWER','AUTHOR')
    or p_assign is null then raise exception 'invalid role request' using errcode='22023'; end if;
  perform pg_advisory_xact_lock(hashtext('studentxorb_editorial_super_admin_guard'));
  if not public.has_editorial_role(array['SUPER_ADMIN']) and not (public.has_editorial_role(array['ADMINISTRATOR']) and p_role_name in ('EDITOR','REVIEWER','AUTHOR')) then raise exception 'not permitted to assign role' using errcode='42501'; end if;
  if not exists(select 1 from auth.users where id=p_user_id) then raise exception 'target user not found' using errcode='P0002'; end if;
  if not p_assign and p_role_name='SUPER_ADMIN' then
    select count(*) into v_super_admin_count from public.editorial_role_assignments where role_name='SUPER_ADMIN';
    if v_super_admin_count<=1 then raise exception 'cannot remove the last super admin' using errcode='42501'; end if;
  end if;
  if p_assign then insert into public.editorial_role_assignments(user_id,role_name,assigned_by) values(p_user_id,p_role_name,v_actor) on conflict(user_id,role_name) do nothing;
  else delete from public.editorial_role_assignments where user_id=p_user_id and role_name=p_role_name; end if;
  insert into public.editorial_activity_logs(actor_user_id,action,entity_type,entity_id,metadata)
  values(v_actor,case when p_assign then 'role_assigned' else 'role_removed' end,'user',p_user_id,jsonb_build_object('role_name',p_role_name));
end; $$;

create function public.editorial_publish_due_articles(p_limit integer default 50)
returns integer language plpgsql security definer set search_path=pg_catalog as $$
declare v_row public.editorial_articles;v_after public.editorial_articles;v_review public.editorial_article_reviews;v_count integer:=0;
begin
  if auth.role() is distinct from 'service_role' then raise exception 'worker authorization required' using errcode='42501'; end if;
  if p_limit is null or p_limit<1 or p_limit>100 then raise exception 'invalid batch size' using errcode='22023'; end if;
  for v_row in select a.* from public.editorial_articles a where a.status='scheduled' and a.scheduled_at<=now()
    order by a.scheduled_at,a.id limit p_limit for update skip locked loop
    select * into v_review from public.editorial_article_reviews where article_id=v_row.id order by event_order desc limit 1;
    if not found or v_review.decision<>'approved' or v_review.content_version<>v_row.content_version then continue; end if;
    update public.editorial_articles set status='published',published_at=now(),scheduled_at=null,version=version+1,updated_at=now()
      where id=v_row.id and status='scheduled' and scheduled_at<=now() returning * into v_after;
    if found then perform public.editorial_record_change(v_after,null,'Scheduled publication','article_published',true);v_count:=v_count+1; end if;
  end loop;return v_count;
end; $$;

create function public.editorial_claim_revalidation_events(p_limit integer default 20,p_lease_seconds integer default 120)
returns table(event_id uuid,article_id uuid,paths text[],attempts integer,lease_token uuid)
language plpgsql security definer set search_path=pg_catalog as $$
begin
  if auth.role() is distinct from 'service_role' then raise exception 'worker authorization required' using errcode='42501'; end if;
  if p_limit is null or p_lease_seconds is null or p_limit<1 or p_limit>100 or p_lease_seconds<10 or p_lease_seconds>900 then raise exception 'invalid worker arguments' using errcode='22023'; end if;
  update public.editorial_revalidation_outbox q set dead_lettered_at=now(),locked_until=null,lease_token=null,
    last_error=coalesce(q.last_error,'maximum attempts exhausted after lease expiry')
    where q.processed_at is null and q.dead_lettered_at is null and q.attempts>=q.max_attempts
      and (q.locked_until is null or q.locked_until<now());
  return query with picked as (
    select q.id from public.editorial_revalidation_outbox q where q.processed_at is null and q.dead_lettered_at is null
      and q.attempts<q.max_attempts and q.next_attempt_at<=now()
      and (q.locked_until is null or q.locked_until<now()) order by q.next_attempt_at,q.created_at limit p_limit for update skip locked
  ), claimed as (
    update public.editorial_revalidation_outbox q set locked_until=now()+make_interval(secs=>p_lease_seconds),
      lease_token=gen_random_uuid(),attempts=q.attempts+1
      from picked p where q.id=p.id returning q.id,q.article_id,q.paths,q.attempts,q.lease_token
  ) select c.id,c.article_id,c.paths,c.attempts,c.lease_token from claimed c;
end; $$;
create function public.editorial_complete_revalidation_event(p_event_id uuid,p_lease_token uuid,p_succeeded boolean,p_error text default null)
returns void language plpgsql security definer set search_path=pg_catalog as $$
begin
  if auth.role() is distinct from 'service_role' then raise exception 'worker authorization required' using errcode='42501'; end if;
  if p_event_id is null or p_lease_token is null or p_succeeded is null then raise exception 'invalid completion request' using errcode='22023'; end if;
  if p_succeeded then update public.editorial_revalidation_outbox set processed_at=now(),locked_until=null,lease_token=null,last_error=null
    where id=p_event_id and lease_token=p_lease_token and locked_until>now() and processed_at is null and dead_lettered_at is null;
  else update public.editorial_revalidation_outbox set locked_until=null,lease_token=null,
    next_attempt_at=now()+make_interval(secs=>least(3600,15*power(2,least(attempts,8))::integer)),
    dead_lettered_at=case when attempts>=max_attempts then now() else null end,
    last_error=left(coalesce(p_error,'revalidation failed'),2000)
    where id=p_event_id and lease_token=p_lease_token and locked_until>now() and processed_at is null and dead_lettered_at is null; end if;
  if not found then raise exception 'lease is stale, expired, or already completed' using errcode='40001'; end if;
end; $$;

alter table public.editorial_role_assignments enable row level security;
alter table public.editorial_categories enable row level security;
alter table public.editorial_authors enable row level security;
alter table public.editorial_articles enable row level security;
alter table public.editorial_tags enable row level security;
alter table public.editorial_article_tags enable row level security;
alter table public.editorial_article_revisions enable row level security;
alter table public.editorial_article_reviews enable row level security;
alter table public.editorial_media_assets enable row level security;
alter table public.editorial_activity_logs enable row level security;
alter table public.editorial_revalidation_outbox enable row level security;
create policy editorial_roles_read_self_or_admin on public.editorial_role_assignments for select to authenticated using(user_id=auth.uid() or public.has_editorial_role(array['SUPER_ADMIN','ADMINISTRATOR']));
create policy editorial_categories_read on public.editorial_categories for select to anon,authenticated using(is_active or public.has_editorial_role(array['SUPER_ADMIN','ADMINISTRATOR','EDITOR_IN_CHIEF','EDITOR']));
create policy editorial_categories_manage on public.editorial_categories for all to authenticated using(public.has_editorial_role(array['SUPER_ADMIN','ADMINISTRATOR','EDITOR_IN_CHIEF','EDITOR'])) with check(public.has_editorial_role(array['SUPER_ADMIN','ADMINISTRATOR','EDITOR_IN_CHIEF','EDITOR']));
create policy editorial_authors_read on public.editorial_authors for select to authenticated using(account_user_id=auth.uid() or public.has_editorial_role(array['SUPER_ADMIN','ADMINISTRATOR','EDITOR_IN_CHIEF','EDITOR']));
create policy editorial_authors_manage on public.editorial_authors for all to authenticated using(public.has_editorial_role(array['SUPER_ADMIN','ADMINISTRATOR','EDITOR_IN_CHIEF'])) with check(public.has_editorial_role(array['SUPER_ADMIN','ADMINISTRATOR','EDITOR_IN_CHIEF']));
create policy editorial_articles_read on public.editorial_articles for select to authenticated using(public.has_editorial_role(array['SUPER_ADMIN','ADMINISTRATOR','EDITOR_IN_CHIEF','EDITOR']) or (owner_user_id=auth.uid() and public.has_editorial_role(array['AUTHOR'])) or (status='in_review' and public.has_editorial_role(array['REVIEWER'])));
create policy editorial_tags_read on public.editorial_tags for select to anon,authenticated using(true);
create policy editorial_tags_manage on public.editorial_tags for all to authenticated using(public.has_editorial_role(array['SUPER_ADMIN','ADMINISTRATOR','EDITOR_IN_CHIEF','EDITOR'])) with check(public.has_editorial_role(array['SUPER_ADMIN','ADMINISTRATOR','EDITOR_IN_CHIEF','EDITOR']));
create policy editorial_article_tags_read on public.editorial_article_tags for select to authenticated using(
  public.has_editorial_role(array['SUPER_ADMIN','ADMINISTRATOR','EDITOR_IN_CHIEF','EDITOR'])
  or exists(select 1 from public.editorial_articles a where a.id=article_id and a.owner_user_id=auth.uid() and public.has_editorial_role(array['AUTHOR']))
  or exists(select 1 from public.editorial_articles a where a.id=article_id and a.status='in_review' and public.has_editorial_role(array['REVIEWER'])));
create policy editorial_article_tags_manage on public.editorial_article_tags for all to authenticated using(public.has_editorial_role(array['SUPER_ADMIN','ADMINISTRATOR','EDITOR_IN_CHIEF','EDITOR'])) with check(public.has_editorial_role(array['SUPER_ADMIN','ADMINISTRATOR','EDITOR_IN_CHIEF','EDITOR']));
create policy editorial_revisions_read on public.editorial_article_revisions for select to authenticated using(
  public.has_editorial_role(array['SUPER_ADMIN','ADMINISTRATOR','EDITOR_IN_CHIEF','EDITOR'])
  or exists(select 1 from public.editorial_articles a where a.id=article_id and a.owner_user_id=auth.uid() and public.has_editorial_role(array['AUTHOR']))
  or exists(select 1 from public.editorial_articles a where a.id=article_id and a.status='in_review' and public.has_editorial_role(array['REVIEWER'])));
create policy editorial_reviews_read on public.editorial_article_reviews for select to authenticated using(
  public.has_editorial_role(array['SUPER_ADMIN','ADMINISTRATOR','EDITOR_IN_CHIEF','EDITOR'])
  or exists(select 1 from public.editorial_articles a where a.id=article_id and a.owner_user_id=auth.uid() and public.has_editorial_role(array['AUTHOR']))
  or exists(select 1 from public.editorial_articles a where a.id=article_id and a.status='in_review' and public.has_editorial_role(array['REVIEWER'])));
create policy editorial_media_read on public.editorial_media_assets for select to authenticated using(public.has_editorial_role(array['SUPER_ADMIN','ADMINISTRATOR','EDITOR_IN_CHIEF','EDITOR','AUTHOR']));
create policy editorial_activity_read on public.editorial_activity_logs for select to authenticated using(public.has_editorial_role(array['SUPER_ADMIN','ADMINISTRATOR']));

-- Revoke default and direct application/service-role table access. SECURITY DEFINER
-- functions are the only article/history write path; service_role is reserved for
-- scheduler/revalidation RPCs and remains exclusively server-side.
revoke all on public.editorial_role_assignments,public.editorial_categories,public.editorial_authors,public.editorial_articles,
  public.editorial_tags,public.editorial_article_tags,public.editorial_article_revisions,public.editorial_article_reviews,
  public.editorial_media_assets,public.editorial_activity_logs,public.editorial_revalidation_outbox from public,anon,authenticated,service_role;
revoke all on public.editorial_public_articles,public.editorial_public_authors,public.editorial_public_article_tags from public,anon,authenticated,service_role;
grant select on public.editorial_public_articles,public.editorial_public_authors,public.editorial_public_article_tags,
  public.editorial_categories,public.editorial_tags to anon;
grant select on public.editorial_public_articles,public.editorial_public_authors,public.editorial_categories,public.editorial_tags,
  public.editorial_public_article_tags,public.editorial_article_tags,public.editorial_role_assignments,public.editorial_authors,public.editorial_articles,
  public.editorial_article_revisions,public.editorial_article_reviews,public.editorial_media_assets,public.editorial_activity_logs to authenticated;

revoke all on function public.editorial_record_change(public.editorial_articles,uuid,text,text,boolean) from public,anon,authenticated,service_role;
revoke all on function public.editorial_create_article(jsonb) from public,anon,authenticated,service_role;
revoke all on function public.editorial_update_article(uuid,bigint,jsonb) from public,anon,authenticated,service_role;
revoke all on function public.editorial_transition_article(uuid,bigint,text,text,timestamptz) from public,anon,authenticated,service_role;
revoke all on function public.editorial_import_legacy_article(text,jsonb) from public,anon,authenticated,service_role;
revoke all on function public.editorial_assign_role(uuid,text,boolean) from public,anon,authenticated,service_role;
revoke all on function public.editorial_publish_due_articles(integer) from public,anon,authenticated,service_role;
revoke all on function public.editorial_claim_revalidation_events(integer,integer) from public,anon,authenticated,service_role;
revoke all on function public.editorial_complete_revalidation_event(uuid,uuid,boolean,text) from public,anon,authenticated,service_role;
grant execute on function public.editorial_create_article(jsonb) to authenticated;
grant execute on function public.editorial_update_article(uuid,bigint,jsonb) to authenticated;
grant execute on function public.editorial_transition_article(uuid,bigint,text,text,timestamptz) to authenticated;
grant execute on function public.editorial_import_legacy_article(text,jsonb) to authenticated;
grant execute on function public.editorial_assign_role(uuid,text,boolean) to authenticated;
grant execute on function public.editorial_publish_due_articles(integer) to service_role;
grant execute on function public.editorial_claim_revalidation_events(integer,integer) to service_role;
grant execute on function public.editorial_complete_revalidation_event(uuid,uuid,boolean,text) to service_role;
commit;
