-- Creates a brand-new, already-confirmed throwaway account for one e2e run.
-- No email is sent. Replace the two values, run it in the Supabase SQL editor,
-- then put the same email and password in E2E_EMAIL / E2E_PASSWORD.
-- The test run deletes the account at the end (Settings > Delete my account).
do $$
declare
  v_email text := 'e2e-CHANGE-ME@nautiq-e2e.test';
  v_password text := 'CHANGE-ME-to-a-long-random-password';
  v_id uuid := gen_random_uuid();
begin
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change
  ) values (
    '00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated', v_email,
    extensions.crypt(v_password, extensions.gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}', '{"full_name":"E2E Tester"}', now(), now(),
    '', '', '', ''
  );
  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), v_id, v_id::text,
    jsonb_build_object('sub', v_id::text, 'email', v_email, 'email_verified', true),
    'email', now(), now(), now());
end $$;
