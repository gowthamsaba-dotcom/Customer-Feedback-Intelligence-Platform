import { Router, type IRouter } from "express";
import healthRouter from "./health";
import productsRouter from "./products";
import uploadsRouter from "./uploads";
import feedbackRouter from "./feedback";
import supabaseFeedbackRouter from "./supabase-feedback";
import aiAnalysisRouter from "./ai-analysis";

const router: IRouter = Router();

router.use(healthRouter);
router.use(productsRouter);
router.use(uploadsRouter);
router.use(feedbackRouter);
router.use(supabaseFeedbackRouter);
router.use(aiAnalysisRouter);

export default router;
