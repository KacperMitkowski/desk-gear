import { createRouteHandler } from "uploadthing/next"

import { fileRouter } from "@/lib/uploadthing/file-router"

// Router sprawdza rolę ADMIN w swoim middleware (R3). Token czyta z UPLOADTHING_TOKEN dopiero przy żądaniu,
// więc build działa bez niego.
export const runtime = "nodejs"

export const { GET, POST } = createRouteHandler({ router: fileRouter })
