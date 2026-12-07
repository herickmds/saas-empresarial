import { Search } from "lucide-react";
import { Button, inputClass } from "./ui";

/** Busca via GET: o termo fica na URL e a página é renderizada no servidor. */
export function SearchForm({ action, defaultValue, placeholder }: { action: string; defaultValue?: string; placeholder: string }) {
  return (
    <form action={action} role="search" className="mb-4 flex max-w-md gap-2">
      <label htmlFor="q" className="sr-only">
        {placeholder}
      </label>
      <input id="q" name="q" type="search" defaultValue={defaultValue} placeholder={placeholder} className={inputClass} />
      <Button type="submit" variant="secondary" aria-label="Buscar">
        <Search className="h-4 w-4" aria-hidden="true" />
      </Button>
    </form>
  );
}
