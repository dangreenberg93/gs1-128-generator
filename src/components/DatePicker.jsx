import * as React from "react"
import { format } from "date-fns"
import { Calendar as CalendarIcon } from "lucide-react"

import { cn } from "../lib/utils"
import { Button } from "./ui/button"
import { Calendar } from "./ui/calendar"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "./ui/popover"

export function DatePicker({ value, onChange, className }) {
  const [date, setDate] = React.useState(() => {
    if (value) {
      try {
        return new Date(value)
      } catch {
        return undefined
      }
    }
    return undefined
  })
  const [open, setOpen] = React.useState(false)

  React.useEffect(() => {
    if (value) {
      try {
        const parsedDate = new Date(value)
        if (!isNaN(parsedDate.getTime())) {
          setDate(parsedDate)
        }
      } catch {
        setDate(undefined)
      }
    } else {
      setDate(undefined)
    }
  }, [value])

  const handleSelect = (selectedDate) => {
    setDate(selectedDate)
    if (onChange && selectedDate) {
      // Convert to YYYY-MM-DD format for backend
      const formatted = format(selectedDate, "yyyy-MM-dd")
      onChange(formatted)
    } else if (onChange && !selectedDate) {
      onChange("")
    }
    // Close popover after selection
    setOpen(false)
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant={"outline"}
          size="sm"
          className={cn(
            "w-full justify-start text-left font-normal h-9",
            !date && "text-muted-foreground",
            className
          )}
        >
          <CalendarIcon className="mr-1.5 h-3.5 w-3.5" />
          <span className="text-xs">{date ? format(date, "MMM d, yyyy") : "Pick a date"}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          selected={date}
          onSelect={handleSelect}
          initialFocus
        />
      </PopoverContent>
    </Popover>
  )
}
