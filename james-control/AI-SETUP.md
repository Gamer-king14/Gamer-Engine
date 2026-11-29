# James 2.0 — KI-Backend setup

This folder contains a browser chat UI and a Supabase Edge Function. The UI never stores the model provider secret.

## Files
- index.html: chat client
- connect.html: stores the Supabase project URL and public anon/publishable key in browser localStorage
- supabase/functions/james-chat/index.ts: server-side proxy to the OpenAI API

## Setup required (not performed automatically)
1. In Supabase, install/use the Supabase CLI in a computer environment with the project linked.
2. Place the Edge Function file at `supabase/functions/james-chat/index.ts`.
3. Configure the project secret `OPENAI_API_KEY` only through Supabase Function Secrets. Never paste it into GitHub, this chat, or a browser file.
4. Deploy the function `james-chat`.
5. Test the website. The chat sends the last 12 messages to the function and receives a reply.

A model API may have usage charges. Do not enable billing or add a payment method without a parent/guardian's permission. This scaffold is not deployed or live until the function is configured and deployed.
