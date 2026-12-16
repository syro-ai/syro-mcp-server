export const SYRO_MCP_PROTOCOL_VERSION = '2025-11-25' as const;
export const SYRO_MCP_SDK_VERSION = '1.29.0' as const;

export type SyroMcpProtocolDescriptor = {
  protocolVersion: typeof SYRO_MCP_PROTOCOL_VERSION;
  sdkPackage: '@modelcontextprotocol/sdk';
  sdkVersion: typeof SYRO_MCP_SDK_VERSION;
  transport: 'stdio';
  authBoundary: 'syro_api_key';
  tokenPassthrough: false;
};

export function syroMcpProtocolDescriptor(): SyroMcpProtocolDescriptor {
  return {
    protocolVersion: SYRO_MCP_PROTOCOL_VERSION,
    sdkPackage: '@modelcontextprotocol/sdk',
    sdkVersion: SYRO_MCP_SDK_VERSION,
    transport: 'stdio',
    authBoundary: 'syro_api_key',
    tokenPassthrough: false
  };
}

export function assertSyroMcpProtocolRuntime(env: NodeJS.ProcessEnv = process.env): void {
  const configured = String(env.SYRO_MCP_PROTOCOL_VERSION || '').trim();
  if (configured && configured !== SYRO_MCP_PROTOCOL_VERSION) {
    throw new Error(`Unsupported SYRO_MCP_PROTOCOL_VERSION. Expected ${SYRO_MCP_PROTOCOL_VERSION}.`);
  }
}
