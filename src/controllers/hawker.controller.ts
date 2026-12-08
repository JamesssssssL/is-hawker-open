import type { NextFunction, Request, Response } from "express";
import { searchHawkerCentres } from "../services/hawker.service.js";
import type { HawkerSearchResponse } from "../types/hawker.js";

// GET /api/hawkers?q=adam
export async function getHawkerCentres(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const query = String(req.query.q ?? "").trim();
    const page = parsePositiveInt(req.query.page, 1);
    const limit = parsePositiveInt(req.query.limit, 5);


    if (query.length > 100) {
      res
        .status(400)
        .json({ error: "Search query must be 100 characters or fewer." });
      return;
    }


    if (page === null) {
      res.status(400).json({ error: "page must be a positive integer." });
      return;
    }

    if (limit === null || limit > 100) {
      res.status(400).json({ error: "limit must be between 1 and 100." });
      return;
    }

    const { total, data } = await searchHawkerCentres(query, page, limit);
    const totalPages = Math.ceil(total / limit);

    const body: HawkerSearchResponse = {
      query,
      count: data.length,
      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1,
      },
      data,
    };

    res.json(body);
  } catch (error) {
    next(error);
  }
}



function parsePositiveInt(value: unknown, fallback: number): number | null {
  if (value === undefined) return fallback;
  if (typeof value !== "string" || !/^\d+$/.test(value)) return null;

  const parsed = Number(value);
  return parsed >= 1 ? parsed : null;
}