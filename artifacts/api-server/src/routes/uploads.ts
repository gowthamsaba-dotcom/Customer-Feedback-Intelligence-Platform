import { Router, type IRouter } from "express";
import { eq, and } from "drizzle-orm";
import { db, feedbackUploadsTable, productsTable } from "@workspace/db";
import {
  CreateUploadParams,
  CreateUploadBody,
  ListUploadsParams,
  GetUploadParams,
  ListUploadsResponse,
  GetUploadResponse,
} from "@workspace/api-zod";

function serializeUpload(u: any) {
  return { ...u, createdAt: u.createdAt instanceof Date ? u.createdAt.toISOString() : u.createdAt };
}

const router: IRouter = Router();

router.get("/products/:productId/uploads", async (req, res): Promise<void> => {
  const params = ListUploadsParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const uploads = await db
    .select()
    .from(feedbackUploadsTable)
    .where(eq(feedbackUploadsTable.productId, params.data.productId))
    .orderBy(feedbackUploadsTable.createdAt);
  res.json(ListUploadsResponse.parse(uploads.map(serializeUpload)));
});

router.post("/products/:productId/uploads", async (req, res): Promise<void> => {
  const params = CreateUploadParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const body = CreateUploadBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }
  const [product] = await db.select().from(productsTable).where(eq(productsTable.id, params.data.productId));
  if (!product) {
    res.status(404).json({ error: "Product not found" });
    return;
  }
  const [upload] = await db
    .insert(feedbackUploadsTable)
    .values({ productId: params.data.productId, filename: body.data.filename, rowCount: body.data.rowCount })
    .returning();
  await db
    .update(productsTable)
    .set({ uploadCount: product.uploadCount + 1 })
    .where(eq(productsTable.id, params.data.productId));
  res.status(201).json(GetUploadResponse.parse(serializeUpload(upload)));
});

router.get("/products/:productId/uploads/:uploadId", async (req, res): Promise<void> => {
  const params = GetUploadParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [upload] = await db
    .select()
    .from(feedbackUploadsTable)
    .where(and(eq(feedbackUploadsTable.id, params.data.uploadId), eq(feedbackUploadsTable.productId, params.data.productId)));
  if (!upload) {
    res.status(404).json({ error: "Upload not found" });
    return;
  }
  res.json(GetUploadResponse.parse(serializeUpload(upload)));
});

export default router;
