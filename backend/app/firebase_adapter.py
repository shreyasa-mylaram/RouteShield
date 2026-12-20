"""
Optional Firebase Firestore & Storage integration guide / adapter stub.

Set `FIREBASE_CREDENTIALS_PATH` and `FIREBASE_STORAGE_BUCKET` in your environment
and install `firebase-admin` to switch RoadGuard AI from local SQLite storage to
Firebase Firestore + Firebase Storage in production.
"""

from __future__ import annotations

import os
from typing import Optional


def is_firebase_configured() -> bool:
    return bool(
        os.environ.get("FIREBASE_CREDENTIALS_PATH")
        and os.environ.get("FIREBASE_STORAGE_BUCKET")
    )


class FirebaseStorageAdapter:
    """Drop-in adapter matching the local storage contract."""

    def __init__(self, credentials_path: Optional[str] = None, bucket_name: Optional[str] = None):
        self.credentials_path = credentials_path or os.environ.get("FIREBASE_CREDENTIALS_PATH")
        self.bucket_name = bucket_name or os.environ.get("FIREBASE_STORAGE_BUCKET")
        if not self.credentials_path or not self.bucket_name:
            raise RuntimeError(
                "Firebase is not configured. Provide FIREBASE_CREDENTIALS_PATH and FIREBASE_STORAGE_BUCKET."
            )
        # import firebase_admin
        # from firebase_admin import credentials, firestore, storage
        # cred = credentials.Certificate(self.credentials_path)
        # firebase_admin.initialize_app(cred, {"storageBucket": self.bucket_name})
        # self.db = firestore.client()
        # self.bucket = storage.bucket()

