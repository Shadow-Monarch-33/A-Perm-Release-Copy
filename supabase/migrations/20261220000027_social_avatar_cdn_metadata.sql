-- Hosted Storage checks authenticated object metadata before serving a private
-- image through its CDN. Keep the same selected-object and audience rules for
-- that check; listing and signed URL creation must still be denied.
alter policy social_selected_avatar on storage.objects
using (
  bucket_id = 'avatars'
  and (
    storage.allow_only_operation('object.get_authenticated')
    or storage.allow_only_operation('object.get_authenticated_info')
  )
  and public.social_avatar_allowed(name)
);
