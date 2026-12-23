import { NextFunction, Request, Response } from "express"
import { isValidObjectId } from "mongoose"
import errors from "../util/errorsContants"
import { HttpError } from "../util/httpError"

// À brancher avec router.param : répond 400 si l'identifiant de l'adresse est mal écrit.
export const checkObjectId = (
  _req: Request,
  _res: Response,
  next: NextFunction,
  id: string,
) => {
  next(
    isValidObjectId(id) ? undefined : new HttpError(400, errors.INVALID_INPUT),
  )
}
