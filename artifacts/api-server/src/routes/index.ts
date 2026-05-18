import { Router, type IRouter } from "express";
import healthRouter from "./health";
import productsRouter from "./products";
import uploadsRouter from "./uploads";
import feedbackRouter from "./feedback";

const router: IRouter = Router();

router.use(healthRouter);
router.use(productsRouter);
router.use(uploadsRouter);
router.use(feedbackRouter);

export default router;
