# Dress Listing AI

## Deploy as a Node web service

1. Upload this folder to a private GitHub repository. Do not upload `.env`.
2. Create a Node.js **Web Service** on Render and connect the repository.
3. Use these settings:
   - Build command: `npm install`
   - Start command: `npm start`
   - Environment variable: `OPENAI_API_KEY` (your OpenAI API key)
4. Deploy. The service reads the platform-provided `PORT` automatically.

The Excel template is included at `templates/listing-template.xlsx`. The shared
style-name service is configured in `supabase-config.js` and is safe to ship in
the browser because it uses a Supabase publishable key, not a secret key.
