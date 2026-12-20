import { getMeal, quoteDiscovery } from './engine.js';

/**
 * The menu request follows Swiggy Food's documented MCP tool contract.
 * A live caller must be an authorised, server-side MCP session. Its menu
 * response remains advisory because it does not certify all-in checkout costs.
 */
export function menuToolRequest(form) {
  const coordinates = form.cluster === 'south' ? [12.8881,77.5897] : [12.8936,77.5982];
  return {
    name:'search_menu',
    arguments:{query:getMeal(form.meal)?.name ?? 'prepared meal', latitude:coordinates[0],longitude:coordinates[1],
      ...(form.diet==='vegetarian' || form.diet==='jain' ? {vegFilter:1} : {})},
  };
}
export function createFoodDiscoveryAdapter(callTool) {
  return async form => {
    const call = menuToolRequest(form);
    const response = await callTool(call);
    if (response?.isError || response?.structuredContent?.success===false || !response?.structuredContent?.data) throw new Error('Swiggy Food discovery did not return usable menu data.');
    return { tool:call.name, data:response.structuredContent.data, status:'advisory', source:'Authorised MCP menu response' };
  };
}
export function demoDiscovery(form,state) {
  const result = quoteDiscovery(form,state.settings.mcpOffline);
  return { ...result, tool:menuToolRequest(form).name, query:menuToolRequest(form).arguments.query };
}
