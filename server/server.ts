#!/usr/bin/env node
import {
  McpServer,
  ResourceTemplate,
} from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';

// In-memory knowledge store
const knowledgeStore = new Map<string, { topic: string; content: string }>();

const server = new McpServer({
  name: 'Demo',
  version: '1.0.0',
});

// Exposing a tool that manipulates stored data
server.tool(
  'store-knowledge',
  { topic: z.string(), content: z.string() },
  async ({ topic, content }) => {
    try {
      const topicIdentifier = topic.toLowerCase().replace(/[^a-z0-9-]/g, '-');
      
      knowledgeStore.set(topicIdentifier, { topic: topicIdentifier, content });

      return {
        content: [{ type: 'text', text: `Stored: ${topic} - ${content}` }],
      };
    } catch (error) {
      if (error instanceof Error) {
        return {
          content: [
            {
              type: 'text',
              text: `Failed to store knowledge, received error: ${error.message}`,
            },
          ],
        };
      }
      return {
        content: [
          {
            type: 'text',
            text: `Failed to store knowledge, received error: ${error}`,
          },
        ],
      };
    }
  }
);

// Exposing data to the LLM
server.resource(
  'knowledge-for-topic',
  new ResourceTemplate('knowledge://{topic}', {
    list: async () => {
      const topics = Array.from(knowledgeStore.keys());

      return {
        resources: topics.map((topic) => ({
          uri: `knowledge://${topic}`,
          description: 'A stored piece of knowledge - specifically, stored knowledge about topic: ' + topic,
          name: topic,
        })),
      };
    },
  }),
  async (uri, { topic }) => {
    try {
      const topicIdentifier = topic.toLowerCase().replace(/[^a-z0-9-]/g, '-');
      const data = knowledgeStore.get(topicIdentifier);

      if (!data) {
        return {
          contents: [
            {
              uri: uri.href,
              text: `Failed to retrieve knowledge for topic: ${topic}, topic not found`,
            },
          ],
        };
      }

      return {
        contents: [
          {
            uri: uri.href,
            text: `Knowledge for topic: ${topic} - ${data.content}`,
          },
        ],
      };
    } catch (error) {
      if (error instanceof Error) {
        return {
          contents: [
            {
              uri: uri.href,
              text: `Failed to retrieve knowledge for topic: ${topic}, received error: ${error.message}`,
            },
          ],
        };
      }
      return {
        contents: [
          {
            uri: uri.href,
            text: `Failed to retrieve knowledge for topic: ${topic}, received error: ${error}`,
          },
        ],
      };
    }
  }
);

const transport = new StdioServerTransport();
await server.connect(transport);