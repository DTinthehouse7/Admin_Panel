/** 包装现有 ProtoStore，阶段 1 不重写审核状态机或 localStorage 结构。 */
export function useOrderRepository() {
  const store = window.ProtoStore;
  if (!store) throw new Error("ProtoStore 未加载");
  window.OrderSeed.bootstrapProduction(store);

  return {
    store,
    orders: () => store.orders(),
    saveOrders: (orders) => store.saveOrders(orders),
    transition: (action, no, payload) => store.transition(action, no, payload),
    subscribe: (fn) => store.subscribe(fn)
  };
}
