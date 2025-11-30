export function formatLastOpenedDate(date: Date | undefined): string {
    const todaysDate = new Date();
    if (!date) {
        return "Unknown";
    }
    if (date < todaysDate){
        // if the document was last modifed less than a week ago, write "X days ago" 
        const diffTime = Math.abs(todaysDate.getTime() - date.getTime());
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)); 
        if (diffDays < 7) {
            //if less than a day, show hours ago
            if (diffDays === 1) {
                const diffHours = Math.ceil(diffTime / (1000 * 60 * 60));
                if (diffHours < 24) {
                    return `${diffHours} hour${diffHours > 1 ? 's' : ''} ago`;
                }

                if (diffHours === 24) {
                    return `1 day ago`;
                }
                if(diffHours < 1) {
                   return `Just now`;
                }
            }
            return `${diffDays} day${diffDays > 1 ? 's' : ''} ago`;
        }
    }
    // in montreal time zone
    return date.toLocaleString("en-CA", {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
    });
}