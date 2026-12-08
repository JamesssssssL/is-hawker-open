import type { NextFunction, Request, Response } from "express";
import { searchHawkerCentres } from "../services/hawker.service.js";
import type { HawkerSearchResponse, NearbyOptions } from "../types/hawker.js";

const DEFAULT_RADIUS_KM = 2;
const MAX_RADIUS_KM = 50;

// GET /api/hawkers?q=adam&page=1&limit=5&lat=1.32&lng=103.84&radius=2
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

    const hasLat = req.query.lat !== undefined;
    const hasLng = req.query.lng !== undefined;

    if (hasLat !== hasLng) {
      res.status(400).json({ error: "lat and lng must be provided together." });
      return;
    }

    let nearby: NearbyOptions | undefined;

    if (hasLat && hasLng) {
      const lat = parseNumber(req.query.lat);
      const lng = parseNumber(req.query.lng);

      if (lat === null || lat < -90 || lat > 90) {
        res
          .status(400)
          .json({ error: "lat must be a number between -90 and 90." });
        return;
      }

      if (lng === null || lng < -180 || lng > 180) {
        res
          .status(400)
          .json({ error: "lng must be a number between -180 and 180." });
        return;
      }

      let radiusKm = DEFAULT_RADIUS_KM;

      if (req.query.radius !== undefined) {
        const radius = parseNumber(req.query.radius);

        if (radius === null || radius <= 0 || radius > MAX_RADIUS_KM) {
          res.status(400).json({
            error: `radius must be a number greater than 0 and at most ${MAX_RADIUS_KM}.`,
          });
          return;
        }

        radiusKm = radius;
      }

      nearby = { lat, lng, radiusKm };
    }

    const { total, data } = await searchHawkerCentres(
      query,
      page,
      limit,
      nearby,
    );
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

function parseNumber(value: unknown): number | null {
  if (typeof value !== "string" || value.trim() === "") return null;

  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}
