// OpenAPI 3.1 description of the public API, served at /api/docs.
const id = { type: 'string', pattern: '^[a-f0-9]{24}$' };
const idParam = { name: 'id', in: 'path', required: true, schema: id };
const json = (schema) => ({ content: { 'application/json': { schema } } });
const ok = (description, schema = { type: 'object' }) => ({ description, ...json(schema) });
const errors = {
  400: { $ref: '#/components/responses/BadRequest' },
  401: { $ref: '#/components/responses/Unauthorized' },
  404: { $ref: '#/components/responses/NotFound' },
};

export const openapiSpec = {
  openapi: '3.1.0',
  info: {
    title: 'DocuMind AI API',
    version: '1.0.0',
    description:
      'REST API for DocuMind AI. Authentication uses an HttpOnly JWT cookie (`documind_token`) set by /auth/login and /auth/register.',
  },
  servers: [{ url: '/api' }],
  components: {
    securitySchemes: { cookieAuth: { type: 'apiKey', in: 'cookie', name: 'documind_token' } },
    schemas: {
      Error: {
        type: 'object',
        properties: {
          message: { type: 'string' },
          details: { type: 'array', items: { type: 'object', properties: { path: { type: 'string' }, message: { type: 'string' } } } },
        },
      },
      User: {
        type: 'object',
        properties: { _id: id, name: { type: 'string' }, email: { type: 'string' }, avatar: { type: 'string' } },
      },
      Workspace: {
        type: 'object',
        properties: {
          _id: id,
          name: { type: 'string' },
          ownerId: id,
          role: { type: 'string', enum: ['owner', 'admin', 'member'] },
          memberCount: { type: 'integer' },
        },
      },
      Document: {
        type: 'object',
        properties: {
          _id: id,
          workspaceId: id,
          title: { type: 'string' },
          originalName: { type: 'string' },
          fileUrl: { type: 'string' },
          fileType: { type: 'string', enum: ['pdf', 'docx', 'txt'] },
          fileSize: { type: 'integer' },
          status: { type: 'string', enum: ['uploaded', 'processing', 'ready', 'failed'] },
          totalPages: { type: 'integer' },
          totalChunks: { type: 'integer' },
          errorMessage: { type: 'string' },
          createdAt: { type: 'string', format: 'date-time' },
        },
      },
      Chat: {
        type: 'object',
        properties: { _id: id, workspaceId: id, title: { type: 'string' }, documentIds: { type: 'array', items: id } },
      },
      Source: {
        type: 'object',
        properties: {
          sourceId: { type: 'string', example: 'S1' },
          documentId: id,
          documentTitle: { type: 'string' },
          pageNumber: { type: 'integer' },
          chunkId: id,
          excerpt: { type: 'string' },
          score: { type: 'number' },
        },
      },
      Message: {
        type: 'object',
        properties: {
          _id: id,
          chatId: id,
          role: { type: 'string', enum: ['user', 'assistant'] },
          content: { type: 'string' },
          sources: { type: 'array', items: { $ref: '#/components/schemas/Source' } },
          createdAt: { type: 'string', format: 'date-time' },
        },
      },
    },
    responses: {
      BadRequest: { description: 'Validation error', ...json({ $ref: '#/components/schemas/Error' }) },
      Unauthorized: { description: 'Not authenticated', ...json({ $ref: '#/components/schemas/Error' }) },
      NotFound: { description: 'Not found or not accessible', ...json({ $ref: '#/components/schemas/Error' }) },
    },
  },
  security: [{ cookieAuth: [] }],
  paths: {
    '/auth/register': {
      post: {
        tags: ['Auth'],
        summary: 'Create an account (also creates a personal workspace)',
        security: [],
        requestBody: json({
          type: 'object',
          required: ['name', 'email', 'password'],
          properties: { name: { type: 'string' }, email: { type: 'string' }, password: { type: 'string', minLength: 8 } },
        }),
        responses: { 201: ok('Registered', { properties: { user: { $ref: '#/components/schemas/User' } } }), 400: errors[400], 409: ok('Email already registered') },
      },
    },
    '/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Log in',
        security: [],
        requestBody: json({ type: 'object', required: ['email', 'password'], properties: { email: { type: 'string' }, password: { type: 'string' } } }),
        responses: { 200: ok('Logged in', { properties: { user: { $ref: '#/components/schemas/User' } } }), 401: errors[401] },
      },
    },
    '/auth/logout': { post: { tags: ['Auth'], summary: 'Log out', security: [], responses: { 200: ok('Logged out') } } },
    '/auth/me': { get: { tags: ['Auth'], summary: 'Current user', responses: { 200: ok('Current user'), 401: errors[401] } } },
    '/users/me': {
      patch: {
        tags: ['Users'],
        summary: 'Update profile',
        requestBody: json({ type: 'object', properties: { name: { type: 'string' }, avatar: { type: 'string', format: 'uri' } } }),
        responses: { 200: ok('Updated'), 400: errors[400] },
      },
    },
    '/users/me/password': {
      patch: {
        tags: ['Users'],
        summary: 'Change password (signs out other sessions)',
        requestBody: json({ type: 'object', required: ['currentPassword', 'newPassword'], properties: { currentPassword: { type: 'string' }, newPassword: { type: 'string' } } }),
        responses: { 200: ok('Updated'), 400: errors[400] },
      },
    },
    '/workspaces': {
      get: { tags: ['Workspaces'], summary: "List the user's workspaces", responses: { 200: ok('Workspaces') } },
      post: {
        tags: ['Workspaces'],
        summary: 'Create workspace',
        requestBody: json({ type: 'object', required: ['name'], properties: { name: { type: 'string' } } }),
        responses: { 201: ok('Created'), 400: errors[400] },
      },
    },
    '/workspaces/{id}': {
      parameters: [idParam],
      get: { tags: ['Workspaces'], summary: 'Workspace details with members', responses: { 200: ok('Workspace'), 404: errors[404] } },
      patch: {
        tags: ['Workspaces'],
        summary: 'Rename workspace (owner/admin)',
        requestBody: json({ type: 'object', required: ['name'], properties: { name: { type: 'string' } } }),
        responses: { 200: ok('Updated'), 403: ok('Forbidden'), 404: errors[404] },
      },
      delete: { tags: ['Workspaces'], summary: 'Delete workspace and all its data (owner)', responses: { 200: ok('Deleted'), 403: ok('Forbidden'), 404: errors[404] } },
    },
    '/workspaces/{id}/stats': {
      parameters: [idParam],
      get: { tags: ['Workspaces'], summary: 'Usage statistics', responses: { 200: ok('Stats') } },
    },
    '/workspaces/{id}/members': {
      parameters: [idParam],
      post: {
        tags: ['Workspaces'],
        summary: 'Add a member by email (owner/admin)',
        requestBody: json({ type: 'object', required: ['email'], properties: { email: { type: 'string' }, role: { type: 'string', enum: ['admin', 'member'] } } }),
        responses: { 201: ok('Added'), 404: errors[404], 409: ok('Already a member') },
      },
    },
    '/workspaces/{id}/members/{userId}': {
      parameters: [idParam, { name: 'userId', in: 'path', required: true, schema: id }],
      patch: {
        tags: ['Workspaces'],
        summary: 'Change member role (owner)',
        requestBody: json({ type: 'object', required: ['role'], properties: { role: { type: 'string', enum: ['admin', 'member'] } } }),
        responses: { 200: ok('Updated') },
      },
      delete: { tags: ['Workspaces'], summary: 'Remove member, or leave workspace', responses: { 200: ok('Removed') } },
    },
    '/documents/upload': {
      post: {
        tags: ['Documents'],
        summary: 'Upload a PDF, DOCX or TXT file. Processing starts asynchronously.',
        requestBody: {
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                required: ['file', 'workspaceId'],
                properties: { file: { type: 'string', format: 'binary' }, workspaceId: id, title: { type: 'string' } },
              },
            },
          },
        },
        responses: { 201: ok('Uploaded', { properties: { document: { $ref: '#/components/schemas/Document' } } }), 400: errors[400], 413: ok('File too large'), 429: ok('Rate limited') },
      },
    },
    '/documents': {
      get: {
        tags: ['Documents'],
        summary: 'List documents in a workspace',
        parameters: [
          { name: 'workspaceId', in: 'query', required: true, schema: id },
          { name: 'search', in: 'query', schema: { type: 'string' } },
          { name: 'status', in: 'query', schema: { type: 'string', enum: ['uploaded', 'processing', 'ready', 'failed'] } },
        ],
        responses: { 200: ok('Documents', { properties: { documents: { type: 'array', items: { $ref: '#/components/schemas/Document' } } } }) },
      },
    },
    '/documents/{id}': {
      parameters: [idParam],
      get: { tags: ['Documents'], summary: 'Document details', responses: { 200: ok('Document'), 404: errors[404] } },
      delete: { tags: ['Documents'], summary: 'Delete document, file, chunks and vectors', responses: { 200: ok('Deleted'), 403: ok('Forbidden'), 404: errors[404] } },
    },
    '/documents/{id}/status': {
      parameters: [idParam],
      get: { tags: ['Documents'], summary: 'Processing status', responses: { 200: ok('Status'), 404: errors[404] } },
    },
    '/documents/{id}/file': {
      parameters: [idParam],
      get: { tags: ['Documents'], summary: 'Download / preview the original file', responses: { 200: { description: 'File bytes' }, 404: errors[404] } },
    },
    '/documents/{id}/reprocess': {
      parameters: [idParam],
      post: { tags: ['Documents'], summary: 'Retry processing a failed document', responses: { 202: ok('Queued'), 409: ok('Already processing') } },
    },
    '/chats': {
      get: {
        tags: ['Chats'],
        summary: "List the user's chats in a workspace",
        parameters: [
          { name: 'workspaceId', in: 'query', required: true, schema: id },
          { name: 'search', in: 'query', schema: { type: 'string' } },
        ],
        responses: { 200: ok('Chats') },
      },
      post: {
        tags: ['Chats'],
        summary: 'Create chat. Empty documentIds = all ready documents in the workspace.',
        requestBody: json({
          type: 'object',
          required: ['workspaceId'],
          properties: { workspaceId: id, documentIds: { type: 'array', items: id }, title: { type: 'string' } },
        }),
        responses: { 201: ok('Created', { properties: { chat: { $ref: '#/components/schemas/Chat' } } }), 400: errors[400] },
      },
    },
    '/chats/{id}': {
      parameters: [idParam],
      get: { tags: ['Chats'], summary: 'Chat details', responses: { 200: ok('Chat'), 404: errors[404] } },
      patch: {
        tags: ['Chats'],
        summary: 'Rename chat',
        requestBody: json({ type: 'object', required: ['title'], properties: { title: { type: 'string' } } }),
        responses: { 200: ok('Updated') },
      },
      delete: { tags: ['Chats'], summary: 'Delete chat and messages', responses: { 200: ok('Deleted'), 404: errors[404] } },
    },
    '/chats/{id}/messages': {
      parameters: [idParam],
      get: { tags: ['Chats'], summary: 'Messages in a chat', responses: { 200: ok('Messages', { properties: { messages: { type: 'array', items: { $ref: '#/components/schemas/Message' } } } }) } },
      post: {
        tags: ['Chats'],
        summary: 'Ask a question. Runs RAG through the AI service and stores the answer with sources.',
        requestBody: json({ type: 'object', required: ['content'], properties: { content: { type: 'string', maxLength: 2000 } } }),
        responses: {
          201: ok('Answer', {
            properties: { userMessage: { $ref: '#/components/schemas/Message' }, assistantMessage: { $ref: '#/components/schemas/Message' } },
          }),
          400: errors[400],
          429: ok('Rate limited'),
          502: ok('AI service failure'),
        },
      },
    },
  },
};
