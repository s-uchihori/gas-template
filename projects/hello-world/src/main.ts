function helloWorld(): string {
  const now = Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyy-MM-dd HH:mm:ss');
  return `Hello from hello-world! time=${now}`;
}
