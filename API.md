# SnapPrint Pro API Documentation

Base URL: `http://localhost:3000/api`

## Authentication

All authenticated endpoints require a Bearer token in the Authorization header:

```
Authorization: Bearer <access_token>
```

## Endpoints

### Authentication

#### POST /auth/signup
Create a new user account.

**Request:**
```json
{
  "email": "user@example.com",
  "password": "password123",
  "name": "John Doe"
}
```

**Response:**
```json
{
  "user": {
    "id": "uuid",
    "email": "user@example.com",
    "name": "John Doe",
    "createdAt": "2025-01-01T00:00:00.000Z"
  },
  "tokens": {
    "accessToken": "jwt_token",
    "refreshToken": "refresh_token"
  }
}
```

#### POST /auth/login
Login to existing account.

**Request:**
```json
{
  "email": "user@example.com",
  "password": "password123"
}
```

**Response:** Same as signup

#### POST /auth/refresh
Refresh access token using refresh token.

**Headers:**
```
Authorization: Bearer <refresh_token>
```

**Response:**
```json
{
  "accessToken": "new_jwt_token",
  "refreshToken": "new_refresh_token"
}
```

#### POST /auth/logout
Logout current user.

**Headers:** Requires authentication

### Users

#### GET /users/me
Get current user profile.

**Headers:** Requires authentication

**Response:**
```json
{
  "id": "uuid",
  "email": "user@example.com",
  "name": "John Doe",
  "avatarUrl": null,
  "createdAt": "2025-01-01T00:00:00.000Z"
}
```

#### PATCH /users/me
Update user profile.

**Headers:** Requires authentication

**Request:**
```json
{
  "name": "Jane Doe",
  "avatarUrl": "https://example.com/avatar.jpg"
}
```

### Addresses

#### GET /addresses
Get all addresses for current user.

**Headers:** Requires authentication

**Response:**
```json
[
  {
    "id": "uuid",
    "recipientName": "John Doe",
    "line1": "123 Main St",
    "line2": "Apt 4",
    "city": "New York",
    "state": "NY",
    "zip": "10001",
    "country": "US",
    "phone": "+1234567890",
    "isDefault": true
  }
]
```

#### POST /addresses
Create new address.

**Headers:** Requires authentication

**Request:**
```json
{
  "recipientName": "John Doe",
  "line1": "123 Main St",
  "city": "New York",
  "state": "NY",
  "zip": "10001",
  "country": "US",
  "phone": "+1234567890",
  "isDefault": false
}
```

### Images

#### POST /images/upload
Upload an image.

**Headers:** Requires authentication
**Content-Type:** multipart/form-data

**Request:**
```
file: <image_file>
```

**Response:**
```json
{
  "originalKey": "images/user-id/uuid-timestamp",
  "previewKey": "images/user-id/previews/uuid-timestamp"
}
```

#### POST /images/upload-url
Get signed URL for direct upload.

**Headers:** Requires authentication

**Response:**
```json
{
  "url": "https://s3.amazonaws.com/...",
  "key": "images/user-id/uuid-timestamp"
}
```

### Designs

#### GET /designs
Get all designs for current user.

**Headers:** Requires authentication

#### POST /designs
Create a new design.

**Headers:** Requires authentication

**Request:**
```json
{
  "editorState": {
    "sourceImageKey": "images/...",
    "filters": {
      "brightness": 0,
      "contrast": 0,
      "saturation": 0,
      "warmth": 0,
      "vignette": 0,
      "blur": 0
    },
    "preset": "none",
    "overlays": [],
    "stickers": [],
    "texts": [],
    "rotation": 0
  },
  "sourceImageKey": "images/..."
}
```

### Templates

#### GET /templates
Get all active templates.

**Query Parameters:**
- `category`: Filter by category (christmas, valentine, travel, etc.)

**Response:**
```json
[
  {
    "id": "uuid",
    "name": "Christmas Frame",
    "category": "christmas",
    "overlayAssetKey": "templates/christmas-frame.png",
    "thumbnailKey": "templates/thumbs/christmas-frame.jpg"
  }
]
```

### Products

#### GET /products
Get all products and variants.

**Query Parameters:**
- `type`: Filter by type (print, poster, canvas, calendar)

**Response:**
```json
[
  {
    "id": "uuid",
    "title": "Photo Print",
    "description": "High-quality photo print",
    "type": "print",
    "variants": [
      {
        "id": "uuid",
        "title": "4x6 Photo Print",
        "size": "4x6",
        "priceCents": 499,
        "metadata": {
          "width": 4,
          "height": 6,
          "unit": "inches"
        }
      }
    ]
  }
]
```

### Orders

#### GET /orders
Get all orders for current user.

**Headers:** Requires authentication

#### GET /orders/:id
Get order details.

**Headers:** Requires authentication

#### POST /orders/shipping-estimate
Estimate shipping cost.

**Headers:** Requires authentication

**Request:**
```json
{
  "addressId": "uuid",
  "items": [
    {
      "productVariantId": "uuid",
      "quantity": 1
    }
  ]
}
```

**Response:**
```json
{
  "shippingCents": 595,
  "taxCents": 80,
  "estimatedDays": 7
}
```

### Payments

#### POST /payments/create-intent
Create a payment intent for checkout.

**Headers:** Requires authentication

**Request:**
```json
{
  "designId": "uuid",
  "productVariantId": "uuid",
  "quantity": 1,
  "addressId": "uuid",
  "calendarData": {
    "startMonth": 1,
    "startYear": 2025,
    "photos": ["key1", "key2", ...]
  }
}
```

**Response:**
```json
{
  "clientSecret": "pi_xxx_secret_xxx",
  "orderId": "uuid",
  "amountCents": 1594
}
```

### Webhooks

#### POST /webhooks/stripe
Stripe webhook endpoint (called by Stripe, not client).

**Headers:**
```
stripe-signature: <signature>
```

## Error Responses

All errors follow this format:

```json
{
  "statusCode": 400,
  "message": "Error message",
  "error": "Bad Request"
}
```

### Common Status Codes

- `200` - Success
- `201` - Created
- `400` - Bad Request
- `401` - Unauthorized
- `403` - Forbidden
- `404` - Not Found
- `500` - Internal Server Error

## Rate Limiting

API endpoints are rate-limited to 100 requests per minute per IP address.

When rate limit is exceeded:

```json
{
  "statusCode": 429,
  "message": "Too Many Requests"
}
```
